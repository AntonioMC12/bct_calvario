import { validateMusicalSelection } from './catalog-values.mjs';
import { randomUUID } from 'node:crypto';
import { memberRoles } from '../src/roles.js';
import { normalize } from '../src/parts.js';
import { audit } from './events.mjs';
import { choice, requireThat, text } from './http.mjs';
import { transaction } from './store.mjs';

export function pendingAccessRequests(db) {
  return db.prepare("SELECT count(*) AS pending FROM members WHERE status = 'pending' AND role = 'musician'").get();
}

// RF05–RF08: revocación y borrado físico atómicos.
export async function deleteMember(db, actor, id) {
  return transaction(db, async () => {
    requireThat(await db.prepare("SELECT id FROM members WHERE id = ? AND role = 'director' AND status = 'active'").get(actor.id),403,'Solo Dirección puede eliminar usuarios.');
    requireThat(id !== actor.id,409,'No puedes eliminar tu propia cuenta.');
    requireThat(await db.prepare('SELECT id FROM members WHERE id = ?').get(id),404,'No se encuentra el usuario.');
    requireThat(!await db.prepare('SELECT id FROM material_loans WHERE member_id = ? AND returned_at IS NULL').get(id),409,'Registra la devolución del material prestado antes de eliminar el usuario.');
    for (const table of ['sessions','account_tokens','google_identities','push_subscriptions','intentions','presence','inbox','material_requests','material_loans']) {
      await db.prepare('DELETE FROM ' + table + ' WHERE member_id = ?').run(id);
    }
    // El gestor asume la custodia de las correcciones conservadas de otros miembros.
    for (const table of ['intentions','presence']) {
      await db.prepare('UPDATE ' + table + ' SET updated_by = ? WHERE updated_by = ?').run(actor.id,id);
    }
    await db.prepare('UPDATE members SET reviewed_by = NULL WHERE reviewed_by = ?').run(id);
    await db.prepare('UPDATE material_requests SET reviewed_by = NULL WHERE reviewed_by = ?').run(id);
    await db.prepare('UPDATE notices SET author_id = NULL WHERE author_id = ?').run(id);
    await db.prepare('DELETE FROM audit WHERE actor_id = ? OR target = ?').run(id,id);
    for (const formation of await db.prepare('SELECT event_id,positions FROM formations').all()) {
      const positions = JSON.parse(formation.positions);
      if (positions.includes(id)) await db.prepare('UPDATE formations SET positions = ?, version = version + 1 WHERE event_id = ?')
        .run(JSON.stringify(positions.map(value => value === id ? null : value)),formation.event_id);
    }
    await db.prepare('DELETE FROM members WHERE id = ?').run(id);
    await audit(db,actor.id,'member.delete',id);
    return { id,deleted:true };
  });
}

export async function reviewMember(db, actor, id, input) {
  const status = choice(input.status, ['active','rejected'], 'Resolución');
  const targetId = text(input.memberId, 64, 'Ficha existente');
  requireThat(!targetId || status === 'active', 422, 'Solo se puede vincular una solicitud al aprobarla.');
  return transaction(db, async () => {
    const pending = await db.prepare(`
      SELECT email, password, password_enabled, requires_email_verification, email_verified_at
      FROM members WHERE id = ? AND status = 'pending' AND role = 'musician'
    `).get(id);
    requireThat(pending, 409, 'La solicitud ya no está pendiente.');
    if (status === 'active') {
      requireThat(!pending.requires_email_verification || pending.email_verified_at, 409, 'El solicitante aún debe confirmar su correo.');
    }
    const timestamp = new Date().toISOString();
    if (targetId) {
      requireThat(pending.email_verified_at, 409, 'Para vincular la ficha hay que confirmar el correo de la solicitud.');
      const target = await db.prepare(`
        SELECT id FROM members WHERE id = ? AND email IS NULL AND status = 'active' AND role = 'musician'
      `).get(targetId);
      requireThat(target, 409, 'La ficha ya no está disponible para vincular.');
      await db.prepare('UPDATE sessions SET member_id = ? WHERE member_id = ?').run(targetId,id);
      await db.prepare('UPDATE google_identities SET member_id = ? WHERE member_id = ?').run(targetId,id);
      await db.prepare('UPDATE audit SET actor_id = ? WHERE actor_id = ?').run(targetId,id);
      await db.prepare('DELETE FROM members WHERE id = ?').run(id);
      await db.prepare(`
        UPDATE members SET email = ?, password = ?, password_enabled = ?, email_verified_at = ?, reviewed_at = ?, reviewed_by = ?
        WHERE id = ?
      `).run(pending.email,pending.password,pending.password_enabled,pending.email_verified_at,timestamp,actor.id,targetId);
      await audit(db, actor.id, 'access.link_member', targetId);
      return { status, id:targetId };
    }
    await db.prepare('UPDATE members SET status = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?')
      .run(status,timestamp,actor.id,id);
    await audit(db, actor.id, 'access.' + status, id);
    return { status };
  });
}

export async function saveMember(db, actor, input, id = null) {
  const name = text(input.name, 120, 'Nombre y apellidos', true);
  const instrument = text(input.instrument, 80, 'Instrumento');
  const voice = text(input.voice, 80, 'Voz');

  return transaction(db, async () => {
    const previous = id ? await db.prepare("SELECT instrument,voice,secondary_voice FROM members WHERE id = ? AND status = 'active'").get(id) : null;
    if (id) requireThat(previous,404,'No se encuentra un músico activo.');
    const secondary = input.secondary_voice === undefined && previous?.instrument === instrument ?
      previous.secondary_voice : text(input.secondary_voice,80,'Segunda voz');
    if ((!previous || previous.instrument !== instrument || previous.voice !== voice) && (instrument || voice)) {
      await validateMusicalSelection(db,instrument,voice);
    }
    if (secondary) {
      requireThat(normalize(instrument) && normalize(voice) && normalize(secondary) && normalize(voice) !== normalize(secondary),
        422,'La segunda voz debe ser distinta de la principal y pertenecer al mismo instrumento.');
      if (previous?.instrument !== instrument || previous?.secondary_voice !== secondary) {
        await validateMusicalSelection(db,instrument,secondary);
      }
    }
    if (!id) {
      const memberId = randomUUID();
      await db.prepare(`
        INSERT INTO members(id, password, name, instrument, voice, secondary_voice, status, created_at, password_enabled)
        VALUES (?, '', ?, ?, ?, ?, 'active', ?, 0)
      `).run(memberId, name, instrument, voice, secondary, new Date().toISOString());
      await audit(db, actor.id, 'member.create', memberId);
      return { id:memberId };
    }
    const result = await db.prepare(`
      UPDATE members SET name = ?, instrument = ?, voice = ?, secondary_voice = ?
      WHERE id = ? AND status = 'active'
    `).run(name, instrument, voice, secondary, id);
    requireThat(result.changes, 404, 'No se encuentra un músico activo.');
    await audit(db, actor.id, 'member.update', id);
    return { id };
  });
}

export async function deactivateMember(db, id, actorId = null) {
  return transaction(db, async () => {
    const result = await db.prepare(`
      UPDATE members SET status = 'inactive' WHERE id = ? AND status = 'active' AND role <> 'director'
    `).run(id);
    requireThat(result.changes, 404, 'No se encuentra un músico activo.');
    await db.prepare('DELETE FROM sessions WHERE member_id = ?').run(id);
    await db.prepare('DELETE FROM account_tokens WHERE member_id = ?').run(id);
    if (actorId) await audit(db, actorId, 'member.deactivate', id);
    return { id, status:'inactive' };
  });
}

export async function grantDirector(db, actor, id) {
  return setMemberRole(db, actor, id, 'director');
}

export async function setMemberRole(db, actor, id, role) {
  requireThat(memberRoles.includes(role),422,'Selecciona un rol válido.');
  return transaction(db, async () => {
    const manager = await db.prepare("SELECT id FROM members WHERE id = ? AND status = 'active' AND role = 'director'").get(actor.id);
    requireThat(manager,403,'Solo el Director General puede asignar cargos.');
    const result = await db.prepare(`
      UPDATE members SET role = ?
      WHERE id = ? AND status = 'active' AND role <> 'director' AND role <> ? AND email IS NOT NULL
    `).run(role,id,role);
    requireThat(result.changes,409,'Selecciona un músico activo con cuenta y un cargo disponible distinto del actual.');
    await audit(db,actor.id,role === 'director' ? 'member.grant_director' : 'member.set_role',id);
    return { id,role };
  });
}

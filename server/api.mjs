import { randomUUID } from 'node:crypto';
import { body, HttpError, json, requireThat, text } from './http.mjs';
import { checkPassword, endSession, expiredCookie, getMember, hashPassword, sessionCookie, startSession, tokenHash } from './security.mjs';
import { attendanceReport, calendarFile, cancelEvent, eventAudience, eventDetail, eventList, visibleEvent, saveEvent, saveIntention, savePresence, sendDueReminders } from './events.mjs';
import { attendanceRoles, canManage, canManageEvents, canManageMaterial, eventRoles, managementRoles,
  materialRoles, repertoireRoles } from '../src/roles.js';
import { catalog, saveWork, servePdf, approveScore, approveScores, discardScore, exportScores, uploadPdf } from './music.mjs';
import { listWorks, recordingBodyLimit, saveRecording, serveRecording } from './recordings.mjs';
import { deleteMember, grantDirector, setMemberRole, deactivateMember, pendingAccessRequests, reviewMember, saveMember } from './members.mjs';
import { changeMaterial, materialDirectory, saveMaterial, personalMaterial, requestMaterial, resolveMaterialRequest } from './material.mjs';
import { validateMusicalSelection, catalogValues, removeCatalogValue, saveCatalogValue } from './catalog-values.mjs';
import { formation, saveFormation, saveTemplate } from './formations.mjs';
import { transaction } from './store.mjs';
import { createAccountMail } from './account-mail.mjs';
import { authenticateWithGoogle } from './google.mjs';
import { subscribe, unsubscribe } from './push.mjs';
import { noticeAudience, notifyAccessRequest, pollDetail, publishNotice, voteInPoll } from './notices.mjs';
import { changeScoreAudio, serveScoreAudio } from './score-audio.mjs';
import { personalProfile, profileBodyLimit, savePersonalProfile } from './profile.mjs';

const pdfLimit = 7_100_000;
const eventBodyLimit = 500_000;
const now = () => new Date().toISOString();

function loginResult(request,response,status,token,secure,value = {}) {
  if (!token) return json(response,status,value);
  if (request.hosted) return json(response,status,{ ...value,sessionToken:token });
  return json(response,status,value,{ 'Set-Cookie':sessionCookie(token,secure) });
}

function publicAccount(member) {
  if (!member) return null;
  if (member.status === 'pending') return {
    id: member.id, name: member.name, status: member.status, email: member.email,
    needsEmailVerification: Boolean(member.requires_email_verification && !member.email_verified_at),
  };
  return member.status === 'active' ? member : { id: member.id, name: member.name, status: member.status };
}

function email(value) {
  const address = text(value, 254, 'Correo electrónico', true).toLowerCase();
  requireThat(/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(address), 422, 'Introduce un correo electrónico válido.');
  return address;
}

function password(value, min) {
  requireThat(typeof value === 'string' && value.length >= min && value.length <= 128,
    422, 'La contraseña debe tener entre ' + min + ' y 128 caracteres.');
  return value;
}

async function dashboard(db, member) {
  await sendDueReminders(db);
  const director = canManage(member.role);
  const [notices,events,works,options,profile,requests] = await Promise.all([
    db.prepare(`
      WITH visible AS (
        SELECT notice_id AS id, read_at, 0 AS sent_only FROM inbox WHERE member_id = ?
        UNION ALL
        SELECT n.id, CAST(NULL AS TEXT), 1 FROM notices n JOIN notice_content c ON c.notice_id = n.id
          WHERE n.author_id = ? AND NOT EXISTS (SELECT 1 FROM inbox i WHERE i.notice_id = n.id AND i.member_id = ?)
      )
      SELECT n.id, n.title, n.message, n.created_at, n.event_id, v.read_at, v.sent_only, c.markup, c.kind,
        CASE WHEN c.poll IS NULL THEN 0 ELSE 1 END AS has_poll
      FROM visible v JOIN notices n ON n.id = v.id LEFT JOIN notice_content c ON c.notice_id = n.id
      WHERE COALESCE(c.kind, 'message') <> 'access_request' OR ? = 'director'
      ORDER BY n.created_at DESC, n.id DESC
    `).all(member.id, director ? member.id : null, member.id, member.role),
    eventList(db, member),
    catalog(db, member),
    catalogValues(db),
    db.prepare('SELECT profile_photo, profile_nickname FROM members WHERE id = ?').get(member.id),
    director ? pendingAccessRequests(db) : null,
  ]);
  return { member:{ ...member, ...profile }, events, notices, works, catalogValues:options,
    ...(requests ? { pendingAccessRequests:requests.pending } : {}), updatedAt: now() };
}

export function createApi(db, { sendMail, accountClock, google, push, publicSite, background, allowManualRequests = false } = {}) {
  const dummyHash = hashPassword(randomUUID());
  const accountMail = sendMail && createAccountMail(db,sendMail,{ now:accountClock,background });
  const attempts = new Map();

  function rateLimit(request, operation, limit, interval) {
    const time = Date.now();
    const key = operation + ':' + request.socket.remoteAddress;
    const record = attempts.get(key);
    const stillValid = record?.expires > time;
    const count = stillValid ? record.count : 0;
    requireThat(count < limit, 429, 'Demasiados intentos. Inténtalo más tarde.');
    attempts.set(key, { count: count + 1, expires: stillValid ? record.expires : time + interval });
  }

  async function handle(request, response, pathname, expectedOrigin) {
    const method = request.method;
    const member = await getMember(db, request);
    const secure = expectedOrigin.startsWith('https://');
    if (method !== 'GET') {
      const origin = request.headers.origin;
      requireThat(!origin || origin === expectedOrigin, 403, 'Origen no autorizado.');
    }

    if (method === 'GET' && pathname === '/api/session') {
      return json(response, 200, { member: publicAccount(member), google: google?.config ?? null,
        pushEnabled: Boolean(push), mailEnabled:Boolean(accountMail), accessRequestsEnabled:Boolean(accountMail) || allowManualRequests, catalogValues:await catalogValues(db) });
    }

    if (method === 'POST' && pathname === '/api/logout') {
      await body(request);
      await endSession(db, request);
      return json(response, 200, {}, request.hosted ? {} : { 'Set-Cookie':expiredCookie(secure) });
    }

    if (method === 'POST' && pathname === '/api/auth/google') {
      rateLimit(request, 'google', 20, 60000);
      const result = await authenticateWithGoogle(db,google,request,await body(request));
      return loginResult(request,response,200,result.token,secure,{ linked:Boolean(result.linked) });
    }

    if (method === 'POST' && ['/api/account/forgot','/api/account/resend','/api/account/verify','/api/account/reset'].includes(pathname)) {
      requireThat(accountMail,503,'El envío de correo aún no está configurado para este piloto.');
      const input = await body(request);
      if (pathname === '/api/account/forgot') {
        rateLimit(request, 'technical-mail', 8, 300000);
        const recipient = await db.prepare(`
          SELECT id, email FROM members WHERE email = ? AND status IN ('active','pending') AND password_enabled = 1
        `).get(email(input.email));
        if (recipient) await accountMail.issue(recipient, 'reset', publicSite ?? expectedOrigin);
        return json(response, 202, {});
      }
      if (pathname === '/api/account/resend') {
        rateLimit(request, 'technical-mail', 8, 300000);
        const current = await getMember(db, request);
        requireThat(current && current.id === member?.id && current.status === 'pending', 403, 'Inicia sesión con la solicitud pendiente.');
        requireThat(!request.headers['x-calvario-account'] || request.headers['x-calvario-account'] === current.id,
          409, 'La cuenta activa ha cambiado.', 'account_changed');
        if (!current.email_verified_at) await accountMail.issue(current, 'verify', publicSite ?? expectedOrigin);
        return json(response, 202, {});
      }
      rateLimit(request, 'account-token', 20, 60000);
      if (pathname === '/api/account/verify') await accountMail.verify(input.token);
      else await accountMail.reset(input.token, password(input.password, 12));
      return json(response, 200, {});
    }

    if (method === 'POST' && ['/api/login','/api/request-access'].includes(pathname)) {
      const input = await body(request);
      const signup = pathname === '/api/request-access';
      rateLimit(request, signup ? 'signup' : 'login', signup ? 8 : 20, 60000);
      const address = email(input.email);
      const secret = password(input.password, signup ? 12 : 1);
      let id;
      let verifiedHash;
      if (signup) {
        requireThat(accountMail || allowManualRequests,503,'El alta por correo aún no está configurada para este piloto.');
        const name = text(input.name, 120, 'Nombre y apellidos', true);
        const instrument = text(input.instrument, 80, 'Instrumento', true);
        const voice = text(input.voice, 80, 'Voz');
        await validateMusicalSelection(db,instrument,voice);
        const hash = await hashPassword(secret);
        id = randomUUID();
        await transaction(db, async () => {
          const inserted = await db.prepare(`
            INSERT INTO members(id, email, password, name, instrument, voice, created_at, requires_email_verification)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING
          `).run(id, address, hash, name, instrument, voice, now(),accountMail ? 1 : 0);
          requireThat(inserted.changes, 409, 'Ya existe una cuenta con este correo. Prueba a iniciar sesión.');
          await notifyAccessRequest(db);
        });
        if (accountMail) await accountMail.issue({ id, email: address }, 'verify', publicSite ?? expectedOrigin);
      } else {
        const match = await db.prepare('SELECT id, password FROM members WHERE email = ? AND password_enabled = 1').get(address);
        const valid = await checkPassword(secret, match?.password ?? await dummyHash);
        requireThat(valid && match, 401, 'El correo o la contraseña son incorrectos.');
        id = match.id;
        verifiedHash = match.password;
      }
      const session = await transaction(db, async () => {
        if (!signup) {
          const current = await db.prepare('SELECT password FROM members WHERE id = ?').get(id);
          requireThat(current?.password === verifiedHash, 401, 'El correo o la contraseña son incorrectos.');
        }
        await endSession(db, request);
        return await startSession(db,id,request.hosted);
      });
      return loginResult(request,response,signup ? 201 : 200,session,secure);
    }

    requireThat(member, 401, 'Tu sesión ha caducado. Vuelve a entrar.');
    requireThat(member.status === 'active', 403, 'Tu membresía no está activa.', 'inactive');
    requireThat(!request.headers['x-calvario-account'] || request.headers['x-calvario-account'] === member.id,
      409, 'La cuenta activa ha cambiado.', 'account_changed');

    async function inputFor(roles, limit) {
      if (roles) requireThat(roles.includes(member.role), 403, 'Tu perfil no puede realizar esta operación.');
      const input = await body(request, limit);
      const current = await getMember(db, request);
      requireThat(current?.id === member.id && current.status === 'active', 403, 'Tu membresía no está activa.', 'inactive');
      if (roles) requireThat(roles.includes(current.role), 403, 'Tu perfil no puede realizar esta operación.');
      Object.assign(member, current);
      return input;
    }

    if (method === 'GET' && pathname === '/api/dashboard') return json(response, 200, await dashboard(db, member));
    if (method === 'GET' && pathname === '/api/management/request-count') {
      requireThat(canManage(member.role),403,'Tu perfil no puede consultar las solicitudes.');
      return json(response,200,await pendingAccessRequests(db));
    }
    if (pathname === '/api/profile') {
      if (method === 'GET') return json(response,200,await personalProfile(db,member.id));
      if (method === 'PUT') return json(response,200,await savePersonalProfile(db,member.id,await inputFor(null,profileBodyLimit)));
    }
    if (method === 'POST' && pathname === '/api/reports/attendance') {
      return json(response, 200, await attendanceReport(db, await inputFor(attendanceRoles)));
    }

    if (pathname === '/api/push') {
      requireThat(push,404,'Los avisos push todavía no están configurados.');
      if (method === 'GET') {
        const devices = await db.prepare('SELECT id FROM push_subscriptions WHERE session_token = ?').all(tokenHash(request));
        return json(response,200,{ publicKey:push.publicKey, bindings:devices.map(device => device.id) });
      }
      if (method === 'POST') {
        const input = await inputFor();
        return json(response,200,await subscribe(db,member,tokenHash(request),input));
      }
      if (method === 'DELETE') {
        await unsubscribe(db,tokenHash(request),await inputFor());
        return json(response,200,{});
      }
    }

    if (method === 'GET' && pathname === '/api/management') {
      requireThat(canManage(member.role), 403, 'Tu perfil no puede consultar los contactos.');
      const members = await db.prepare(`
        SELECT id, name, email, instrument, voice, secondary_voice, role, status, created_at, email_verified_at, requires_email_verification
        FROM members ORDER BY name
      `).all();
      return json(response, 200, { members });
    }

    if (method === 'POST' && pathname === '/api/management/members') {
      return json(response, 201, await saveMember(db, member, await inputFor(managementRoles)));
    }
    const directorRoleRoute = pathname.match(/^\/api\/management\/members\/([\w-]+)\/grant-director$/);
    if (method === 'POST' && directorRoleRoute) {
      await inputFor(managementRoles);
      return json(response,200,await grantDirector(db,member,directorRoleRoute[1]));
    }
    const roleRoute = pathname.match(/^\/api\/management\/members\/([\w-]+)\/role$/);
    if (method === 'PUT' && roleRoute) {
      const input = await inputFor(managementRoles);
      return json(response,200,await setMemberRole(db,member,roleRoute[1],input.role));
    }
    const memberRoute = pathname.match(/^\/api\/management\/members\/([\w-]+)(\/deactivate)?$/);
    if (memberRoute) {
      const [, id, deactivate] = memberRoute;
      if (method === 'DELETE' && !deactivate) {
        await inputFor(managementRoles);
        return json(response,200,await deleteMember(db,member,id));
      }
      if (method === 'PUT' && !deactivate) {
        return json(response, 200, await saveMember(db, member, await inputFor(managementRoles), id));
      }
      if (method === 'POST' && deactivate) {
        await inputFor(managementRoles);
        return json(response, 200, await deactivateMember(db, id, member.id));
      }
    }

    if (method === 'GET' && pathname === '/api/my-material') {
      return json(response,200,await personalMaterial(db,member));
    }
    if (method === 'POST' && pathname === '/api/material-requests') {
      return json(response,201,await requestMaterial(db,member,await inputFor()));
    }
    const materialRequestRoute = pathname.match(/^\/api\/material-requests\/([\w-]+)\/(approve|reject|cancel)$/);
    if (method === 'POST' && materialRequestRoute) {
      const [,id,action] = materialRequestRoute;
      await inputFor(action === 'cancel' ? null : materialRoles);
      return json(response,200,await resolveMaterialRequest(db,member,id,action));
    }
    if (method === 'GET' && pathname === '/api/material/request-count') {
      requireThat(canManageMaterial(member.role), 403, 'Tu perfil no puede consultar el material.');
      const { pending } = await db.prepare("SELECT COUNT(*) AS pending FROM material_requests WHERE status = 'pending'").get();
      return json(response,200,{ pending:Number(pending) });
    }
    if (pathname === '/api/material') {
      if (method === 'GET') {
        requireThat(canManageMaterial(member.role), 403, 'Tu perfil no puede consultar el material.');
        return json(response, 200, await materialDirectory(db));
      }
      if (method === 'POST') return json(response, 201, await saveMaterial(db,member,await inputFor(materialRoles)));
    }
    if (method === 'POST' && pathname === '/api/catalog-values') {
      return json(response,201,await saveCatalogValue(db,member,await inputFor(managementRoles)));
    }
    let route = pathname.match(/^\/api\/catalog-values\/([\w-]+)$/);
    if (route && method === 'DELETE') {
      await inputFor(managementRoles);
      return json(response,200,await removeCatalogValue(db,member,route[1]));
    }
    route = pathname.match(/^\/api\/material\/([\w-]+)(?:\/(loan|return|archive|restore))?$/);
    if (route && method === 'PUT' && !route[2]) {
      return json(response,200,await saveMaterial(db,member,await inputFor(materialRoles),route[1]));
    }
    if (route && method === 'POST' && route[2]) {
      return json(response,200,await changeMaterial(db,member,route[1],route[2],await inputFor(materialRoles)));
    }

    route = pathname.match(/^\/api\/requests\/([\w-]+)$/);
    if (route && method === 'PUT') return json(response, 200, await reviewMember(db, member, route[1], await inputFor(managementRoles)));
    if (method === 'GET' && pathname === '/api/events/audience') {
      requireThat(canManageEvents(member.role),403,'Tu perfil no puede preparar convocatorias.');
      return json(response,200,{ members:await eventAudience(db) });
    }
    if (method === 'GET' && pathname === '/api/events/repertoire-options') {
      requireThat(canManageEvents(member.role),403,'Tu perfil no puede preparar convocatorias.');
      return json(response,200,{ works:await listWorks(db) });
    }
    if (method === 'POST' && pathname === '/api/events') {
      return json(response, 201, await saveEvent(db, member, await inputFor(eventRoles, eventBodyLimit)));
    }

    route = pathname.match(/^\/api\/events\/([\w-]+)(?:\/(calendar|cancel|intention|presence|attachments|formation|template)(?:\/([\w-]+))?)?$/);
    if (route) {
      const [, id, action, related] = route;
      if (!action && method === 'GET') return json(response, 200, await eventDetail(db, member, id));
      if (!action && method === 'PUT') return json(response, 200, await saveEvent(db, member, await inputFor(eventRoles, eventBodyLimit), id));
      if (action === 'calendar' && method === 'GET') {
        const data = calendarFile(await visibleEvent(db, member, id));
        return response.writeHead(200, {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'attachment; filename=calvario.ics', 'Cache-Control': 'no-store',
        }).end(data);
      }
      if (action === 'cancel' && method === 'POST') {
        const input = await inputFor(eventRoles);
        return json(response, 200, await cancelEvent(db, member, id, input.version));
      }
      if (action === 'intention' && method === 'PUT') {
        const input = await inputFor(related ? managementRoles : null);
        return json(response, 200, await saveIntention(db, member, id, related ?? member.id, input));
      }
      if (action === 'presence' && method === 'PUT') return json(response, 200, await savePresence(db, member, id, await inputFor(attendanceRoles, 100000)));
      if (action === 'attachments' && method === 'POST') {
        return json(response, 201, await uploadPdf(db, member, await inputFor(eventRoles, pdfLimit), { eventId: id }));
      }
      if (action === 'formation' && method === 'GET') {
        requireThat(canManage(member.role), 403, 'Tu perfil no puede gestionar formaciones.');
        const templates = await db.prepare('SELECT * FROM templates ORDER BY name').all();
        const sources = await db.prepare('SELECT e.id, e.title, e.starts FROM formations f JOIN events e ON e.id = f.event_id WHERE e.id <> ? ORDER BY e.starts DESC').all(id);
        const members = await db.prepare(`
          SELECT m.id, m.name, m.instrument, m.voice, m.status, coalesce(i.value,'unset') AS intention
          FROM members m LEFT JOIN intentions i ON i.member_id = m.id AND i.event_id = ?
          WHERE m.status IN ('active','inactive') ORDER BY m.name
        `).all(id);
        return json(response, 200, { ...await formation(db, id), templates, sources, members });
      }
      if (action === 'formation' && method === 'PUT') return json(response, 200, await saveFormation(db, member, id, await inputFor(managementRoles)));
      if (action === 'template' && method === 'POST') return json(response, 201, await saveTemplate(db, id, await inputFor(managementRoles)));
    }

    if (method === 'GET' && pathname === '/api/notices/audience') {
      requireThat(canManage(member.role),403,'Tu perfil no puede consultar los destinatarios.');
      const members = await noticeAudience(db);
      return json(response,200,{ members, total:members.length });
    }
    if (method === 'POST' && pathname === '/api/notices') {
      const id = await publishNotice(db,member.id,await inputFor(managementRoles));
      return json(response, 201, { id });
    }
    route = pathname.match(/^\/api\/notices\/([\w-]+)\/poll$/);
    if (route && method === 'GET') return json(response,200,await pollDetail(db,route[1],member));
    if (route && method === 'PUT') {
      const { choices } = await inputFor();
      return json(response,200,await voteInPoll(db,route[1],member,choices));
    }
    route = pathname.match(/^\/api\/notices\/([\w-]+)\/receipts$/);
    if (route && method === 'GET') {
      requireThat(canManage(member.role),403,'Tu perfil no puede consultar las lecturas.');
      const counts = await db.prepare(`
        SELECT count(i.member_id) AS total, count(i.read_at) AS confirmed
        FROM notices n LEFT JOIN inbox i ON i.notice_id = n.id WHERE n.id = ?
          AND (n.author_id = ? OR EXISTS (SELECT 1 FROM inbox mine WHERE mine.notice_id = n.id AND mine.member_id = ?)
            OR NOT EXISTS (SELECT 1 FROM notice_content c WHERE c.notice_id = n.id))
        GROUP BY n.id
      `).get(route[1],member.id,member.id);
      requireThat(counts,404,'Aviso no encontrado.');
      return json(response,200,counts);
    }
    route = pathname.match(/^\/api\/notices\/([\w-]+)\/read$/);
    if (route && method === 'PUT') {
      await inputFor();
      const result = await db.prepare(`
        UPDATE inbox SET read_at = coalesce(read_at, ?) WHERE notice_id = ? AND member_id = ?
          AND (? = 'director' OR NOT EXISTS (
            SELECT 1 FROM notice_content c WHERE c.notice_id = inbox.notice_id AND c.kind = 'access_request'
          ))
      `).run(now(), route[1], member.id, member.role);
      requireThat(result.changes, 404, 'Aviso no encontrado.');
      return json(response, 200, {});
    }
    if (method === 'POST' && pathname === '/api/works') return json(response, 201, await saveWork(db, await inputFor(repertoireRoles)));
    route = pathname.match(/^\/api\/works\/([\w-]+)$/);
    if (route && method === 'PUT') return json(response,200,await saveWork(db,await inputFor(repertoireRoles),route[1]));
    route = pathname.match(/^\/api\/works\/([\w-]+)\/recording$/);
    if (route && method === 'GET') return await serveRecording(db,route[1],response);
    if (route && method === 'PUT') {
      return json(response,200,await saveRecording(db,member,route[1],await inputFor(repertoireRoles,recordingBodyLimit)));
    }
    route = pathname.match(/^\/api\/works\/([\w-]+)\/scores$/);
    if (route && method === 'POST') {
      return json(response, 201, await uploadPdf(db, member, await inputFor(repertoireRoles, pdfLimit), { workId: route[1] }));
    }
    if (method === 'POST' && pathname === '/api/scores/export') {
      return await exportScores(db,request,response,member,await inputFor(null,360000));
    }
    if (method === 'PUT' && pathname === '/api/scores/approve') {
      const { ids } = await inputFor(repertoireRoles,360000);
      return json(response,200,await approveScores(db,member,ids));
    }
    route = pathname.match(/^\/api\/files\/([\w-]+)\/audio(?:\/(generate|publish|withdraw|discard|replace|musicxml))?$/);
    if (route) {
      const [,id,action] = route;
      if (method === 'GET' && (!action || action === 'musicxml')) return await serveScoreAudio(db,member,id,response,action === 'musicxml');
      if (method === 'POST' && action && action !== 'musicxml') {
        const input = await inputFor(repertoireRoles,action === 'replace' ? recordingBodyLimit : undefined);
        return json(response,action === 'generate' ? 202 : 200,await changeScoreAudio(db,member,id,action,input));
      }
    }
    route = pathname.match(/^\/api\/files\/([\w-]+)(?:\/(approve|replace))?$/);
    if (route) {
      if (!route[2] && method === 'GET') return await servePdf(db, member, route[1], response);
      if (!route[2] && method === 'DELETE') {
        await inputFor(repertoireRoles);
        return json(response, 200, await discardScore(db,member,route[1]));
      }
      if (route[2] === 'approve' && method === 'PUT') {
        await inputFor(repertoireRoles);
        return json(response, 200, await approveScore(db, member, route[1]));
      }
      if (route[2] === 'replace' && method === 'POST') {
        return json(response, 201, await uploadPdf(db,member,await inputFor(repertoireRoles,pdfLimit),{ replacesId:route[1] }));
      }
    }
    throw new HttpError(404, 'Ruta no encontrada.');
  }

  return async (request, response, pathname, expectedOrigin) => {
    try {
      await handle(request, response, pathname, expectedOrigin);
    } catch (error) {
      if (error instanceof HttpError && !response.headersSent) return json(response, error.status, { error: error.message, code: error.code });
      console.error(error);
      if (!response.headersSent) return json(response, 500, { error: 'No se pudo completar la operación.' });
      response.destroy();
    }
  };
}

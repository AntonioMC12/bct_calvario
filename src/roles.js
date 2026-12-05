export const role = Object.freeze({
  director:'Director General',
  musical_director:'Director Musical',
  treasurer:'Tesorería',
  personnel_manager:'Encargado de Personal',
  material_manager:'Encargado de Material',
  communications:'Comunicación y RRSS',
  other:'Otro',
  musician:'Músico',
});

export const memberRoles = Object.freeze(Object.keys(role));
export const managementRoles = Object.freeze(['director']);
export const materialRoles = Object.freeze([...managementRoles, 'material_manager']);
export const eventRoles = Object.freeze([...managementRoles, 'musical_director', 'communications']);
export const attendanceRoles = Object.freeze([...managementRoles, 'musical_director', 'personnel_manager']);
export const repertoireRoles = Object.freeze([...managementRoles, 'musical_director']);
export const duesRoles = Object.freeze([...managementRoles, 'treasurer']);
export const canManage = role => role === 'director';
export const canManageMaterial = role => materialRoles.includes(role);
export const canManageEvents = role => eventRoles.includes(role);
export const canTakeAttendance = role => attendanceRoles.includes(role);
export const canManageRepertoire = role => repertoireRoles.includes(role);

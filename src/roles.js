export const managementRoles = Object.freeze(['director']);
export const materialRoles = Object.freeze([...managementRoles, 'material_manager']);
export const eventStaffRoles = Object.freeze([...managementRoles, 'voice_lead']);
export const memberRoles = Object.freeze(['musician', 'material_manager', 'voice_lead', ...managementRoles]);
export const canManage = role => role === 'director';
export const canManageMaterial = role => materialRoles.includes(role);
export const canCreateEvents = role => eventStaffRoles.includes(role);
export const canTakeAttendance = role => eventStaffRoles.includes(role);

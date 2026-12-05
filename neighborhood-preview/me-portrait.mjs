export const mePortraitSlots=['default','worried','firm','relieved'];
export const mePortraitURL=(expression='default')=>'/characters/portraits/me-'+expression+'.webp';

const expressions={걱정:'worried',당황:'worried',놀람:'worried',단호:'firm',안도:'relieved',웃음:'relieved'};
export const mePortraitExpression=face=>expressions[face]??'default';

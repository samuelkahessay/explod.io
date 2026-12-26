export const arenas = {
  yard: { name: 'The Yard', hint: 'Crates and cover', kills: 0 },
  crossfire: { name: 'Crossfire', hint: 'Open firing lanes', kills: 5 },
  spire: { name: 'Skyline', hint: 'Rocket jump to the rooftops', kills: 15 },
};
export type ArenaId = keyof typeof arenas;
export type Skin = 'classic' | 'solar' | 'frost';
export type Blast = 'classic' | 'plasma' | 'nova';
export interface Loadout {
  arena: ArenaId;
  skin: Skin;
  blast: Blast;
}
export const weaponColors = {
  solar: [0xff692e, 0x412020, 0xffbb40, 0xffefd7],
  frost: [0x52c7fa, 0x183669, 0xe3fbff, 0x5bfdea],
};
export const blastColors = {
  plasma: [0xcbfeff, 0x54f4ff, 0x458fff, 0x6548ff],
  nova: [0xfff0e4, 0xff7deb, 0xff3b95, 0xb841ff],
};

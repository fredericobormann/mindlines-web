export type Scene = {
  name: string,
  identifier: string,
  index: number,
};

export const characters = ['Alle', 'Arbeiter', 'Butler I', 'Butler II', 'Butler III', 'Cop', 'Daisy', 'E1', 'E2', 'E3', 'E4', 'Erzähler', 'Gast 1', 'Gast 2', 'Gast 3', 'Gast 4', 'Gast 5', 'Gatsby', 'Jordan', 'Mich.', 'Mr. MK', 'Mrs. MK', 'Myrtle', 'Nick', 'REGIE', 'Slagle', 'Tom', 'Wilson', 'Wolfshiem'] as const;

export type Character = typeof characters[number];

export type Line = {
  character: Character,
  line: string,
  reviewTimes?: {
    again: string,
    hard: string,
    good: string,
    easy: string,
  },
  dueTime: string,
}

export const answers = {
  again: 1,
  hard: 2,
  good: 3,
  easy: 4,
};

export type Answer = keyof typeof answers;

export type SceneContent = Scene & { content: Line[] }

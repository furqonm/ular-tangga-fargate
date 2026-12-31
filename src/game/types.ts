export interface BoardEvent {
  from: number;
  to: number;
  type: 'ladder' | 'snake';
}

export interface Player {
  id: string;
  name: string;
  /** Address of a photo; empty = initials */
  avatar: string;
  color: string;
  /** Tile 1..36 */
  position: number;
  finished: boolean;
  isBot?: boolean;
  isCurrentUser?: boolean;
}

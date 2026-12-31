import { both } from './lang';

export const GAME = { snakes: both('Ular Tangga') };

export const T = {
  loadingGame: both((game: string) => `Memuat ${game}...`),
  board3d: both('Papan Ular Tangga 3D bernuansa alam Indonesia'),
  camera: both('Sudut pandang kamera 3D'),
  fromAbove: both('Atas'),
  turnBoard: both('Geser untuk putar 360° • Scroll untuk zoom'),
  rollingDie: both((n: number, all: number) => (all > 1 ? `Melempar dadu ${n}/${all}...` : 'Melempar dadu...')),
  rolled: both((n: number) => `Dapat angka ${n}!`),
};

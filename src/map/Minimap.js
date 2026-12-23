import { drawMap } from './drawMap.js';

export class Minimap {
  constructor(onClick) {
    this.canvas = document.getElementById('minimap');
    this.g = this.canvas.getContext('2d');
    this.canvas.addEventListener('click', onClick);
  }
  draw(data) {
    const { width, height } = this.canvas;
    drawMap(this.g, width, height, { cx: data.player.x, cz: data.player.z, scale: 1.4 }, { ...data, debug: false });
    this.g.fillStyle = '#000';
    this.g.font = 'bold 13px sans-serif';
    this.g.textAlign = 'center';
    this.g.fillText('N', width / 2, 10);
  }
}

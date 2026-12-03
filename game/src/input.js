// input.js — keyboard and mouse state, nothing else.
// The game polls this object once per frame; menus read the same keys,
// so one input path serves the title screen, the countdown and the race.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'brake',
  Enter: 'confirm',
  KeyR: 'restart',
  KeyM: 'mute',
  Escape: 'pause',
};

export class Input {
  constructor() {
    this.held = { up: false, down: false, left: false, right: false, brake: false };
    this.pressed = new Set(); // keys tapped since the last frame consumed them
    this.mouse = { x: 0, y: 0, clicked: false };
    this._onKeyDown = (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(action);
      if (action in this.held) this.held[action] = true;
    };
    this._onKeyUp = (e) => {
      const action = KEYMAP[e.code];
      if (action && action in this.held) this.held[action] = false;
    };
    this._onMouseMove = (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    };
    this._onMouseDown = (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.clicked = true;
    };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
  }

  // True once for a key tapped since the last call; menus use this so a
  // single press never fires twice.
  wasPressed(action) {
    if (this.pressed.has(action)) {
      this.pressed.delete(action);
      return true;
    }
    return false;
  }

  // True once for a mouse click since the last call, with the click point.
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.x, y: this.mouse.y };
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}

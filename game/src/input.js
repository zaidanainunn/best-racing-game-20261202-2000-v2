// Keyboard + mouse input. Arrows/WASD steer, Space = nitro, Enter = confirm.
// Clicks are reported as canvas coordinates for menu buttons.
export function createInput() {
  const keys = new Set();
  const input = {
    keys,
    click: null,
    attach(canvas) {
      window.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
        keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      });
      window.addEventListener('keyup', (e) => {
        keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      });
      canvas.addEventListener('pointerdown', (e) => {
        const r = canvas.getBoundingClientRect();
        input.click = { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
      });
    },
    read() {
      const left = keys.has('ArrowLeft') || keys.has('a');
      const right = keys.has('ArrowRight') || keys.has('d');
      const up = keys.has('ArrowUp') || keys.has('w');
      const down = keys.has('ArrowDown') || keys.has('s');
      const nitro = keys.has(' ');
      const enter = keys.has('Enter');
      const click = input.click;
      input.click = null;
      return { left, right, up, down, nitro, enter, click };
    },
  };
  return input;
}

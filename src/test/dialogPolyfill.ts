// jsdom does not implement <dialog>'s showModal()/close(). This stand-in sets the `open`
// attribute so components render; real modal behaviour (focus trapping, Escape) is checked in
// the browser by Playwright.
if (typeof HTMLDialogElement !== 'undefined') {
  const proto = HTMLDialogElement.prototype;
  if (!proto.showModal || String(proto.showModal).includes('not implemented')) {
    proto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  }
  if (!proto.show) {
    proto.show = function show(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  }
  if (!proto.close || String(proto.close).includes('not implemented')) {
    proto.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
}

export function showGate(host: HTMLElement, title: string, body: string): void {
  host.hidden = false;
  host.replaceChildren();
  const heading = document.createElement('h1');
  heading.textContent = title;
  heading.tabIndex = -1;
  const copy = document.createElement('p');
  copy.textContent = body;
  host.append(heading, copy);
  heading.focus();
}

export function hideGate(host: HTMLElement): void {
  host.hidden = true;
  host.replaceChildren();
}

const template = document.createElement('template');

template.innerHTML = `
  <style>
    :host {
      display: block;
      min-width: 0;
      padding: clamp(1rem, 2.6vw, 2rem);
      border-radius: 1.05rem;
      background: var(--work-card-color, #fffcf3);
    }

    .heading { margin-bottom: .75rem; }

    ::slotted(h4) {
      margin: 0;
      font: 600 clamp(1.25rem, 2.1vw, 1.75rem)/1.2 var(--display, Georgia, serif);
      letter-spacing: -.036em;
      text-wrap: balance;
    }

    ::slotted([slot="context"]) {
      display: block;
      margin-top: .42rem;
      color: var(--muted, #44544e);
      font-weight: 650;
    }

    ::slotted(p) {
      margin: 0;
      color: var(--muted, #44544e);
      text-align: justify;
      text-justify: inter-word;
      hyphens: auto;
    }

    @media (641px <= width <= 850px) {
      :host {
        display: grid;
        grid-template-columns: minmax(0, .85fr) minmax(0, 1.45fr);
        gap: 1.5rem;
      }

      .heading { margin-bottom: 0; }
    }
  </style>

  <div class="heading">
    <slot name="title"></slot>
    <slot name="context"></slot>
  </div>
  <slot></slot>
`;

class WorkCard extends HTMLElement {
  static observedAttributes = ['color'];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).append(template.content.cloneNode(true));
  }

  attributeChangedCallback(name, previousColor, color) {
    if (color && CSS.supports('color', color)) {
      this.style.setProperty('--work-card-color', color);
    } else {
      this.style.removeProperty('--work-card-color');
    }
  }
}

customElements.define('work-card', WorkCard);

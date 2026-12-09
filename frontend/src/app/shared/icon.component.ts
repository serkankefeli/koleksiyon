import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      [attr.width]="size()"
      [attr.height]="size()"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @switch (name()) {
        @case ('menu') { <path d="M4 6h16M4 12h16M4 18h16" /> }
        @case ('x') { <path d="M18 6 6 18M6 6l12 12" /> }
        @case ('search') { <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /> }
        @case ('user') { <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /> }
        @case ('bag') { <path d="M6 8h12l1 13H5L6 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /> }
        @case ('heart') { <path [attr.fill]="filled() ? 'currentColor' : 'none'" d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" /> }
        @case ('message') { <path d="M21 15a4 4 0 0 1-4 4H8l-5 3 1.7-5.1A8 8 0 1 1 21 15Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /> }
        @case ('whatsapp') {
          <circle cx="12" cy="12" r="9" />
          <path d="m5.8 18.2-1.3 3.3 3.5-1.2" />
          <path d="M8.1 7.7c.3-.5.8-.6 1.2-.3l1.4 1.1c.3.2.4.6.2.9l-.7 1.1c.8 1.7 2.1 3 3.8 3.8l1.1-.7c.3-.2.7-.1.9.2l1.1 1.4c.3.4.2.9-.3 1.2-.8.5-1.8.7-2.8.5-4.4-.9-7.9-4.4-8.8-8.8-.2-1 .1-1.9.6-2.7" transform="translate(1.4 1.2) scale(.84)" />
        }
        @case ('logout') { <path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6" /> }
        @case ('grid') { <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /> }
        @case ('list') { <path d="M9 6h12M9 12h12M9 18h12" /><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3" /> }
        @case ('package') { <path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v8l9 5 9-5V8M12 13v8" /> }
        @case ('pin') { <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /> }
        @case ('sliders') { <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h6M14 18h6" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="12" cy="18" r="2" /> }
        @case ('chevron-down') { <path d="m6 9 6 6 6-6" /> }
        @case ('chevron-up') { <path d="m6 15 6-6 6 6" /> }
        @case ('chevron-right') { <path d="m9 18 6-6-6-6" /> }
        @case ('check') { <path d="m5 12 4 4L19 6" /> }
        @case ('mail') { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /> }
        @case ('users') { <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /> }
        @case ('credit-card') { <rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /> }
        @case ('star') { <path d="m12 2 3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1L6.1 20l1.1-6.4L2.5 9 9 8l3-6Z" /> }
        @case ('ticket') { <path d="M2 9a3 3 0 0 0 0 6v4h20v-4a3 3 0 0 0 0-6V5H2v4Z" /><path d="M13 5v2M13 11v2M13 17v2" /> }
        @case ('trend-up') { <path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /> }
        @case ('edit') { <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /> }
        @case ('plus') { <path d="M12 5v14M5 12h14" /> }
        @case ('refresh') { <path d="M20 6v5h-5" /><path d="M4 18v-5h5" /><path d="M18.5 9A7 7 0 0 0 6 6.5L4 9M5.5 15A7 7 0 0 0 18 17.5l2-2.5" /> }
        @case ('trash') { <path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6" /> }
        @case ('image') { <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 20" /> }
        @case ('megaphone') { <path d="m3 11 14-6v14L3 13v-2Z" /><path d="M7 14v5a2 2 0 0 0 2 2h2l-1.5-5.5M21 9v6" /> }
        @case ('arrow-up') { <path d="m18 15-6-6-6 6" /> }
        @case ('arrow-down') { <path d="m6 9 6 6 6-6" /> }
        @case ('chevron-left') { <path d="m15 18-6-6 6-6" /> }
        @case ('eye') { <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /> }
        @case ('save') { <path d="M5 3h12l2 2v16H5V3Z" /><path d="M8 3v6h8V3M8 21v-7h8v7" /> }
      }
    </svg>
  `,
  styles: [':host { display: inline-flex; align-items: center; justify-content: center; line-height: 0; flex: 0 0 auto; }'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(18);
  readonly filled = input(false);
}

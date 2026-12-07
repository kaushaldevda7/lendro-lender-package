/** Small shared pieces of the screens, in the approved design's look. */

import type { ComponentChildren } from "preact";

export const FONT = "Inter, system-ui, sans-serif";
export const PRIMARY = `min-height: 52px; padding: 0 28px; background: #0B6B4F; color: #FFFFFF; border: 0; border-radius: 8px; font: 600 17px ${FONT}; cursor: pointer`;
export const PRIMARY_OFF = `min-height: 52px; padding: 0 28px; background: #9AA3AE; color: #FFFFFF; border: 0; border-radius: 8px; font: 600 17px ${FONT}; cursor: default`;
export const SECONDARY = `min-height: 48px; padding: 0 22px; background: #FFFFFF; color: #0F1B2D; border: 1px solid #0F1B2D; border-radius: 8px; font: 600 16px ${FONT}; cursor: pointer`;
export const BACK = `min-height: 44px; padding: 0; background: transparent; border: 0; color: #46515F; font: 500 15px ${FONT}; text-decoration: underline; cursor: pointer`;
export const CARD = "background: #FFFFFF; border: 1px solid #DDE1E6; border-radius: 12px";
export const INPUT = `min-height: 48px; box-sizing: border-box; width: 100%; padding: 0 14px; border: 1px solid #8B95A1; border-radius: 8px; font: 500 16px ${FONT}; color: #0F1B2D; background: #FFFFFF`;

/** A labelled text box, with an optional sign in front ($) and words after (%, years, a month). */
export function Field(props: {
  label: string;
  value: string;
  onInput: (value: string) => void;
  before?: string;
  after?: string;
  width?: string;
  numeric?: boolean;
  placeholder?: string;
}) {
  return (
    <label style={`display: flex; flex-direction: column; gap: 6px; flex: 1 1 ${props.width ?? "160px"}; min-width: 0; font-size: 14px; font-weight: 600`}>
      {props.label}
      <span style="display: flex; align-items: center; gap: 8px; font-weight: 500; color: #46515F">
        {props.before && <span>{props.before}</span>}
        <input
          class={props.numeric === false ? undefined : "num"}
          type="text"
          inputMode={props.numeric === false ? "text" : "decimal"}
          value={props.value}
          placeholder={props.placeholder}
          onInput={(event) => props.onInput(event.currentTarget.value)}
          style={INPUT}
        />
        {props.after && <span style="white-space: nowrap">{props.after}</span>}
      </span>
    </label>
  );
}

export function Section(props: { title: string; lead?: string; children: ComponentChildren }) {
  return (
    <section style={`${CARD}; padding: 24px; display: flex; flex-direction: column; gap: 16px`}>
      <h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.01em">{props.title}</h2>
      {props.lead && <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #46515F">{props.lead}</p>}
      {props.children}
    </section>
  );
}

export function Problems({ list }: { list: readonly string[] }) {
  if (list.length === 0) return null;
  return (
    <div role="status" style="padding: 14px 16px; background: #FFF4D6; border: 1px solid #C99700; border-radius: 10px; color: #5C4300; font-size: 14px; line-height: 1.5">
      {list.map((item) => (
        <div key={item}>{item}</div>
      ))}
    </div>
  );
}

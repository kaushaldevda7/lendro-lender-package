/**
 * Step 2, Review: every number the check uses, with where it was read from. Any number can be corrected or typed.
 */

import { useEffect, useRef, useState } from "preact/hooks";
import { isChanged, money, stillNeeded, typedAmount, valueOf, withChange, type Changes, type Group, type Review, type RowId } from "./review";
import { BACK, CARD, INPUT, PRIMARY, PRIMARY_OFF, Problems } from "./ui";

const GROUPS: Group[] = ["Business income", "Balance sheet", "Owner"];

export function ReviewStep(props: {
  review: Review;
  changes: Changes;
  setChanges: (changes: Changes) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { review, changes, setChanges } = props;
  const newest = review.years[review.years.length - 1];
  const firstNeeded = stillNeeded(review, changes)[0];
  const [picked, setPicked] = useState<{ id: RowId; year: number } | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  // Where the keyboard's place goes next: to the panel when a number is picked, back to that number afterwards.
  // On a phone the panel sits below the whole list, so without this a tap on a number shows nothing.
  const [move, setMove] = useState<{ to: "panel" | "cell"; n: number } | null>(null);
  const panel = useRef<HTMLHeadingElement>(null);
  const pickedCell = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (move?.to === "panel") panel.current?.focus();
    if (move?.to === "cell") pickedCell.current?.focus();
  }, [move]);

  if (review.rows.length === 0 || newest === undefined) {
    return (
      <main style="max-width: 760px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
        <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Check what we read</h1>
        <Problems list={review.notes} />
        <div>
          <button type="button" onClick={props.onBack} style={BACK}>Back to files</button>
        </div>
      </main>
    );
  }

  const sel = picked ?? (firstNeeded ? { id: firstNeeded.id, year: firstNeeded.year } : { id: review.rows[0]!.id, year: newest });
  const row = review.rows.find((r) => r.id === sel.id) ?? review.rows[0]!;
  const cell = row.cells[sel.year];
  const value = valueOf(review, changes, row.id, sel.year);
  const needed = stillNeeded(review, changes);
  const read = review.rows.reduce((n, r) => n + review.years.filter((y) => r.cells[y]?.amount != null).length, 0);
  const boxText = typed ?? (value === null ? "" : money(value));
  const typedValue = typedAmount(boxText);

  const pick = (id: RowId, year: number) => {
    setPicked({ id, year });
    setTyped(null);
    setMove({ to: "panel", n: (move?.n ?? 0) + 1 });
  };
  const type = (text: string) => {
    setTyped(text);
    const amount = typedAmount(text);
    if (amount === undefined) return;
    // Typing the number that was read is not a change.
    const same = amount !== null && amount === (cell?.amount ?? null);
    setChanges(withChange(changes, row.id, sel.year, amount === null || same ? null : amount));
  };

  return (
    <main style="max-width: 1120px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
      <div style="display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px">
        <div style="display: flex; flex-direction: column; gap: 8px">
          <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Check what we read</h1>
          <p style="margin: 0; font-size: 16px; line-height: 1.5; color: #46515F">Select any number to see where it came from, or to change it.</p>
        </div>
        <div style="font-size: 14px; font-weight: 600">
          {read} {read === 1 ? "number" : "numbers"} read. {needed.length === 0 ? "Nothing left to fill in." : `${needed.length} still ${needed.length === 1 ? "needs" : "need"} a number.`}
        </div>
      </div>

      <Problems list={review.notes} />

      <div style="display: flex; flex-wrap: wrap; align-items: flex-start; gap: 24px">
        <div style={`flex: 999 1 560px; min-width: 0; ${CARD}; overflow: hidden`}>
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 12px 20px; border-bottom: 1px solid #E3E6EA; background: #F6F7F8; font-size: 12px; font-weight: 600; color: #46515F; text-transform: uppercase; letter-spacing: 0.04em">
            <span style="flex: 1 1 200px">Item</span>
            <span style="display: flex; gap: 4px; margin-left: auto">
              {review.years.map((year) => (
                <span key={year} class="cell" style="flex: 0 0 88px; text-align: right; padding: 0 6px; box-sizing: border-box">{year}</span>
              ))}
            </span>
          </div>
          {GROUPS.filter((g) => review.rows.some((r) => r.group === g)).map((group) => (
            <div key={group}>
              <div style="padding: 14px 20px 8px; border-bottom: 1px solid #EEF0F2; font-size: 14px; font-weight: 700">{group}</div>
              {review.rows
                .filter((r) => r.group === group)
                .map((r) => (
                  <div key={r.id} style={`display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; padding: 4px 20px; border-bottom: 1px solid #EEF0F2; background: ${r.id === row.id ? "#E8F3EF" : "#FFFFFF"}`}>
                    <span style="flex: 1 1 200px; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: 6px 0">
                      <span style={`font-size: 15px; font-weight: ${r.id === row.id ? 700 : 500}`}>{r.label}</span>
                      <span style="font-size: 13px; color: #5B6675">{r.from}</span>
                    </span>
                    <span style="display: flex; gap: 4px; margin-left: auto">
                    {review.years.map((year) => {
                      const v = valueOf(review, changes, r.id, year);
                      const missing = v === null && r.required;
                      const changed = isChanged(changes, r.id, year);
                      const on = r.id === sel.id && year === sel.year;
                      return (
                        <button
                          key={year}
                          ref={on ? pickedCell : null}
                          type="button"
                          aria-pressed={on}
                          aria-label={`${r.label}, ${year}: ${v === null ? "no number" : money(v)}${changed ? ", changed by you" : ""}`}
                          onClick={() => pick(r.id, year)}
                          class="num cell"
                          style={`flex: 0 0 88px; box-sizing: border-box; min-height: 44px; padding: 0 6px; text-align: right; border: ${on ? "2px solid #0B6B4F" : "1px solid transparent"}; border-radius: 6px; background: ${missing ? "#FFF4D6" : "transparent"}; color: ${missing ? "#5C4300" : "#0F1B2D"}; font: ${changed ? 700 : 500} 15px Inter, system-ui, sans-serif; cursor: pointer`}
                        >
                          {v === null ? (missing ? "Add" : "–") : money(v)}
                          {changed && <span aria-hidden="true" style="color: #46515F"> *</span>}
                        </button>
                      );
                    })}
                    </span>
                  </div>
                ))}
            </div>
          ))}
          <div style="padding: 10px 20px; font-size: 13px; color: #5B6675">* Typed or changed by you.</div>
        </div>

        <aside
          aria-label="The number you picked"
          onKeyDown={(event) => {
            if (event.key === "Escape") setMove({ to: "cell", n: (move?.n ?? 0) + 1 });
          }}
          style={`flex: 1 1 320px; min-width: 0; ${CARD}; padding: 24px; display: flex; flex-direction: column; gap: 16px`}
        >
          <div style="font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #46515F">{cell && cell.amount !== null ? "Where we found it" : "Type this number"}</div>
          <h2 ref={panel} tabIndex={-1} style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.01em; scroll-margin-top: 72px">
            {row.label}, {sel.year}
          </h2>
          {cell && cell.amount !== null ? (
            <div style="border: 1px solid #C9CFD6; border-radius: 6px; overflow: hidden">
              <div style="padding: 8px 12px; background: #F6F7F8; border-bottom: 1px solid #E3E6EA; font-size: 12px; font-weight: 600; color: #46515F">{cell.where}</div>
              <div style="display: flex; align-items: flex-start; gap: 12px; padding: 10px 12px; background: #FFF1B8">
                <span style="flex: 1 1 auto; min-width: 0; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere">{cell.printed ?? ""}</span>
                <span class="num" style="flex: 0 0 auto; font-size: 15px; font-weight: 700">{money(cell.amount)}</span>
              </div>
            </div>
          ) : (
            <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #5C4300; font-weight: 600">
              {row.emptyMeansNone ? "This box was empty on the return, so it counts as none." : "This number was not read from a file. Type it in below."}
            </p>
          )}
          {cell && cell.amount !== null ? (
            <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">The line as printed in your own PDF, read on this computer.</p>
          ) : (
            row.look && (
              <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #46515F">
                Where to look: {row.from}, {row.look}.
              </p>
            )
          )}
          <label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600">
            Amount for {sel.year}
            <input class="num" type="text" inputMode="decimal" value={boxText} onInput={(event) => type(event.currentTarget.value)} aria-invalid={typedValue === undefined} aria-describedby="amount-help" style={`${INPUT}; font-weight: 600; font-size: 17px`} />
          </label>
          {typedValue === undefined ? (
            <span id="amount-help" role="alert" style="font-size: 13px; line-height: 1.5; color: #8A1C1C; font-weight: 600">That is not a number. Use digits, such as 41,500.</span>
          ) : (
            <span id="amount-help" style="font-size: 13px; line-height: 1.5; color: #5B6675">{cell && cell.amount !== null ? "Wrong? Type the right number. The package will show it as changed by you." : "The package will show it as typed by you."}</span>
          )}
          <div>
            <button type="button" onClick={() => setMove({ to: "cell", n: (move?.n ?? 0) + 1 })} style={`${BACK}; font-size: 14px`}>Back to the list</button>
          </div>
        </aside>
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px">
        <button type="button" onClick={props.onBack} style={BACK}>Back to files</button>
        <button type="button" disabled={needed.length > 0} onClick={props.onNext} style={needed.length > 0 ? PRIMARY_OFF : PRIMARY}>
          Next: the loan
        </button>
      </div>
    </main>
  );
}

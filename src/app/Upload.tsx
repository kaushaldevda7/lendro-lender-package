/**
 * Step 1, Upload: the user adds PDFs, they are read in the browser, and each one is named back in plain words.
 */

import { useEffect, useRef, useState } from "preact/hooks";
import { readFiles } from "../forms/readFile";
import { describeFile, spokenSummary, summaryLine, type Dropped, type FileRow } from "./describe";
import { pagesOfFile } from "./openPdf";
import { send } from "./signal";
import { TYPED_KINDS, typedReturn, typedRow, yearsToOffer, type TypedKind } from "./typed";

export interface LoadedFile {
  id: number;
  /** True for one of Lendro's own made-up sample files. */
  sample: boolean;
  row: FileRow;
  dropped: Dropped;
}

/**
 * The made-up sample company's loan file: three years of its return and K-1, and three years of the owner's
 * personal return. Served from Lendro's own address, and fetched only when the button is pressed.
 */
const sampleUrls = import.meta.glob<string>(
  [
    "../../tests/fixtures/returns/harbor-street-bakery-1120s-202?-form-fields.pdf",
    "../../tests/fixtures/returns/harbor-street-bakery-1120s-k1-202?-form-fields.pdf",
    "../../tests/fixtures/returns/harbor-street-owner-1040-202?-form-fields.pdf",
    "../../tests/fixtures/returns/harbor-street-bakery-4562-2025-form-fields.pdf",
  ],
  { query: "?url", import: "default" },
);

function sampleName(path: string): string {
  const year = /-(20\d\d)-form-fields/.exec(path)?.[1] ?? "";
  if (path.includes("-k1-")) return `Harbor Street Bakery ${year} K-1 (made-up sample).pdf`;
  if (path.includes("-4562-")) return `Harbor Street Bakery ${year} Form 4562 (made-up sample).pdf`;
  if (path.includes("owner-1040")) return `Owner personal return ${year} (made-up sample).pdf`;
  return `Harbor Street Bakery ${year} return (made-up sample).pdf`;
}

let nextId = 1;

function unopened(name: string, password: boolean): { dropped: Dropped; row: FileRow } {
  const dropped: Dropped = password ? { kind: "unopenable", password: true } : { kind: "unopenable" };
  return { dropped, row: describeFile(name, 0, dropped) };
}

/** One file can hold several returns, for example three years saved as one PDF. Each one gets its own row. */
async function load(name: string, blob: Blob, sample: boolean): Promise<LoadedFile[]> {
  const pages = await pagesOfFile(blob);
  const parts: Array<{ dropped: Dropped; row: FileRow }> =
    pages === null || pages === "password"
      ? [unopened(name, pages === "password")]
      : readFiles(pages).map((part, index, all) => ({
          dropped: part.read,
          row: describeFile(name, pages.length, part.read, all.length > 1 ? { firstPage: part.firstPage, lastPage: part.lastPage, later: index > 0 } : undefined),
        }));
  return parts.map(({ dropped, row }) => {
    // The counter hears the form and the year. It never hears the file's name or anything inside the file.
    if (row.ok && row.signal.year !== null) send({ e: "file_read", form: row.signal.form, year: row.signal.year });
    else if (!row.ok) send({ e: "file_unreadable", form: row.signal.form, year: new Date().getFullYear() });
    return { id: nextId++, sample, row, dropped };
  });
}

const PRIMARY =
  "min-height: 48px; padding: 0 22px; background: #0B6B4F; color: #FFFFFF; border: 0; border-radius: 8px; font: 600 16px Inter, system-ui, sans-serif; cursor: pointer";
const SECONDARY =
  "min-height: 48px; padding: 0 22px; background: #FFFFFF; color: #0F1B2D; border: 1px solid #0F1B2D; border-radius: 8px; font: 600 16px Inter, system-ui, sans-serif; cursor: pointer";
const LINK_BUTTON =
  "min-height: 44px; padding: 0 8px; background: transparent; border: 0; color: #46515F; font: 500 14px Inter, system-ui, sans-serif; text-decoration: underline; cursor: pointer";

export function Upload(props: {
  files: LoadedFile[];
  setFiles: (update: (files: LoadedFile[]) => LoadedFile[]) => void;
  /** Called when the sample files are chosen, so the sample company's loan answers can be filled in too. */
  onSamples: () => void;
  /** Opens a check saved earlier. Returns false when the file is not a saved check. */
  onOpenSaved: (fileText: string) => boolean;
  onContinue: () => void;
}) {
  const { files, setFiles, onContinue } = props;
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const savedPicker = useRef<HTMLInputElement>(null);
  const [savedProblem, setSavedProblem] = useState(false);
  const [typing, setTyping] = useState(false);
  // Opening or closing the typing panel removes the button that was pressed, so the keyboard's place is moved by hand.
  const typingHeading = useRef<HTMLHeadingElement>(null);
  const typingOpener = useRef<HTMLButtonElement>(null);
  const typingWasOpen = useRef(false);
  useEffect(() => {
    if (typing) typingHeading.current?.focus();
    else if (typingWasOpen.current) typingOpener.current?.focus();
    typingWasOpen.current = typing;
  }, [typing]);
  const [typedKind, setTypedKind] = useState<TypedKind>("1120-S");
  const offered = yearsToOffer(new Date());
  const [typedYears, setTypedYears] = useState<number[]>(offered);
  const addTyped = () => {
    const years = [...typedYears].sort((a, b) => b - a);
    setFiles((current) => [...current, ...years.map((year) => ({ id: nextId++, sample: false, row: typedRow(typedKind, year), dropped: typedReturn(typedKind, year) }))]);
    setTyping(false);
  };

  async function add(list: Array<{ name: string; blob: Blob | Promise<Blob> }>, sample = false) {
    if (list.length === 0) return;
    setBusy(true);
    for (const item of list) {
      const loaded = await load(item.name, await item.blob, sample);
      setFiles((current) => [...current, ...loaded]);
    }
    setBusy(false);
  }

  const fromFiles = (chosen: FileList | null | undefined) =>
    add(Array.from(chosen ?? []).map((f) => ({ name: f.name, blob: f })));

  const fromSamples = () => {
    props.onSamples();
    return add(
      Object.entries(sampleUrls)
        .map(([path, url]) => ({ name: sampleName(path), url }))
        .sort((a, b) => b.name.localeCompare(a.name))
        .map((s) => ({ name: s.name, blob: s.url().then((address) => fetch(address)).then((response) => response.blob()) })),
      true,
    );
  };

  // "See a sample result" on the front page opens this step with the made-up sample files already added.
  useEffect(() => {
    if (files.length === 0 && new URLSearchParams(window.location.search).get("sample") === "1") void fromSamples();
    // Once, when the step opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anyRead = files.some((f) => f.row.ok);

  // Removing a file removes the button that was pressed, so the keyboard's place goes to "Choose files".
  const chooser = useRef<HTMLButtonElement>(null);
  const remove = (id: number | null) => {
    setFiles((current) => (id === null ? [] : current.filter((x) => x.id !== id)));
    chooser.current?.focus();
  };

  return (
    <main style="max-width: 760px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
      <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Add your tax returns</h1>
      <p style="margin: 0; font-size: 16px; line-height: 1.5; color: #46515F">
        Add your last three business returns and your last three personal returns. PDFs saved from tax software work
        best.
      </p>

      <input
        ref={picker}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(event) => {
          const input = event.currentTarget;
          void fromFiles(input.files).then(() => {
            input.value = "";
          });
        }}
      />

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void fromFiles(event.dataTransfer?.files);
        }}
        style={`background: ${over ? "#EEF6F3" : "#FFFFFF"}; border: 2px dashed ${over ? "#0B6B4F" : "#B9C0C9"}; border-radius: 12px; padding: ${files.length > 0 ? "24px" : "56px 32px"}; display: flex; flex-direction: column; align-items: center; gap: 16px; text-align: center`}
      >
        {files.length === 0 && (
          <svg aria-hidden="true" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#46515F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 16V4"></path>
            <path d="M7 9l5-5 5 5"></path>
            <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>
          </svg>
        )}
        <div style="font-size: 18px; font-weight: 600">{files.length === 0 ? "Drop PDFs here" : "Drop more PDFs here"}</div>
        <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 12px">
          <button ref={chooser} type="button" disabled={busy} onClick={() => picker.current?.click()} style={PRIMARY}>
            Choose files
          </button>
          {files.length === 0 && (
            <button type="button" disabled={busy} onClick={() => void fromSamples()} style={SECONDARY}>
              Try with sample files
            </button>
          )}
        </div>
        <div role="status" aria-live="polite" style="font-size: 14px; color: #46515F; min-height: 20px">
          {busy ? "Reading on this computer…" : files.length > 0 ? <span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap">{spokenSummary(files.map((f) => f.row))}</span> : ""}
        </div>
      </div>

      {files.length > 0 && (
        <>
          <div style="background: #FFFFFF; border: 1px solid #DDE1E6; border-radius: 12px; overflow: hidden">
            {files.map((f) =>
              f.row.ok ? (
                <div key={f.id} style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 14px 20px; border-bottom: 1px solid #EEF0F2">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0B6B4F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M5 12l5 5 9-10"></path>
                  </svg>
                  <div style="flex: 1 1 220px; min-width: 0">
                    <div style="font-size: 15px; font-weight: 600">{f.row.title}</div>
                    <div style="font-size: 13px; color: #5B6675; overflow-wrap: anywhere">{f.row.detail}</div>
                  </div>
                  <button type="button" onClick={() => remove(f.id)} style={LINK_BUTTON}>
                    Remove
                  </button>
                </div>
              ) : (
                <div key={f.id} style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 14px 20px; border-bottom: 1px solid #EEF0F2; background: #FFF8E1">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5C4300" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="9"></circle>
                    <path d="M12 8v5"></path>
                    <path d="M12 16.5v.5"></path>
                  </svg>
                  <div style="flex: 1 1 220px; min-width: 0">
                    <div style="font-size: 15px; font-weight: 600; color: #5C4300">{f.row.title}</div>
                    <div style="font-size: 13px; color: #5C4300; overflow-wrap: anywhere">{f.row.detail}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(f.id)}
                    style="min-height: 44px; padding: 0 8px; background: transparent; border: 0; color: #5C4300; font: 500 14px Inter, system-ui, sans-serif; text-decoration: underline; cursor: pointer"
                  >
                    Remove
                  </button>
                </div>
              ),
            )}
            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 20px; background: #F6F7F8">
              <span style="font-size: 14px; color: #46515F">{summaryLine(files.map((f) => f.row))}</span>
              <button type="button" onClick={() => remove(null)} style={LINK_BUTTON}>
                Remove all
              </button>
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end">
            <button
              type="button"
              disabled={!anyRead || busy}
              onClick={onContinue}
              style={`min-height: 52px; padding: 0 28px; background: ${anyRead ? "#0B6B4F" : "#9AA3AE"}; color: #FFFFFF; border: 0; border-radius: 8px; font: 600 17px Inter, system-ui, sans-serif; cursor: ${anyRead ? "pointer" : "default"}`}
            >
              Check the numbers
            </button>
          </div>
        </>
      )}

      {!typing ? (
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 14px; color: #46515F">
          <span>Only a paper copy or a scan?</span>
          <button ref={typingOpener} type="button" onClick={() => setTyping(true)} style={LINK_BUTTON}>
            Type the numbers yourself
          </button>
        </div>
      ) : (
        <div style="background: #FFFFFF; border: 1px solid #DDE1E6; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 16px">
          <h2 ref={typingHeading} tabIndex={-1} style="margin: 0; font-size: 18px; font-weight: 600">Type the numbers yourself</h2>
          <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #46515F">
            On the next step you type about eight numbers for each year. Each one names the line of your return it comes from.
          </p>
          <fieldset style="margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: 4px">
            <legend style="padding: 0; margin-bottom: 4px; font-size: 15px; font-weight: 600">What kind of business?</legend>
            {TYPED_KINDS.map((choice) => (
              <label key={choice.kind} style="display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 16px; cursor: pointer">
                <input type="radio" name="typed-kind" checked={typedKind === choice.kind} onChange={() => setTypedKind(choice.kind)} style="width: 20px; height: 20px; accent-color: #0B6B4F" />
                {choice.label}
              </label>
            ))}
          </fieldset>
          <fieldset style="margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: 4px">
            <legend style="padding: 0; margin-bottom: 4px; font-size: 15px; font-weight: 600">Which tax years do you have?</legend>
            <div style="display: flex; flex-wrap: wrap; gap: 4px 24px">
              {offered.map((year) => (
                <label key={year} style="display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 16px; cursor: pointer">
                  <input
                    type="checkbox"
                    checked={typedYears.includes(year)}
                    onChange={() => setTypedYears((current) => (current.includes(year) ? current.filter((y) => y !== year) : [...current, year]))}
                    style="width: 20px; height: 20px; accent-color: #0B6B4F"
                  />
                  <span class="num">{year}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px">
            <button type="button" disabled={typedYears.length === 0} onClick={addTyped} style={typedYears.length === 0 ? `${PRIMARY}; background: #9AA3AE; cursor: default` : PRIMARY}>
              Add
            </button>
            <button type="button" onClick={() => setTyping(false)} style={LINK_BUTTON}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <input
        ref={savedPicker}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const input = event.currentTarget;
          const chosen = input.files?.[0];
          if (!chosen) return;
          void chosen.text().then((fileText) => {
            setSavedProblem(!props.onOpenSaved(fileText));
            input.value = "";
          });
        }}
      />
      {files.length === 0 && (
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 14px; color: #46515F">
          <span>Saved a check before?</span>
          <button type="button" onClick={() => savedPicker.current?.click()} style={LINK_BUTTON}>
            Open a saved check
          </button>
          {savedProblem && <span role="status" style="color: #8A1C1C; font-weight: 600">That file is not a saved Lendro check.</span>}
        </div>
      )}

      <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">
        Reads Forms 1040, 1120-S, 1065 and 1120 with their schedules and K-1s, and Form 4562. One business and one owner
        for now.
      </p>
    </main>
  );
}

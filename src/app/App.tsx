/**
 * The check: four steps on one page. Everything the user adds is kept in this page's memory only.
 */

import { useEffect, useState } from "preact/hooks";
import type { ReadFile } from "../forms/readFile";
import { send } from "./signal";
import { Upload, type LoadedFile } from "./Upload";

const STEPS = ["Upload", "Review", "Loan", "Results"] as const;
type Step = (typeof STEPS)[number];

function Header({ step }: { step: Step }) {
  return (
    <header style="background: #FFFFFF; border-bottom: 1px solid #E3E6EA">
      <div style="max-width: 1120px; margin: 0 auto; padding: 16px 32px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 16px">
        <a href="/" style="font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: #0F1B2D; text-decoration: none">
          Lendro
        </a>
        <ol style="margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px 24px; font-size: 14px">
          {STEPS.map((name, i) => (
            <li
              key={name}
              aria-current={name === step ? "step" : undefined}
              style={name === step ? "font-weight: 700; color: #0B6B4F" : "color: #5B6675"}
            >
              {i + 1} {name}
            </li>
          ))}
        </ol>
        <span style="display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: #46515F">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0B6B4F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="11" width="16" height="10" rx="2"></rect>
            <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
          </svg>
          Files stay on this computer
        </span>
      </div>
    </header>
  );
}

export function App() {
  const [step, setStep] = useState<Step>("Upload");
  const [files, setFiles] = useState<LoadedFile[]>([]);

  useEffect(() => send({ e: "upload" }), []);

  const read: ReadFile[] = files.flatMap((f) => (f.dropped.kind === "unopenable" ? [] : [f.dropped]));

  return (
    <div style="min-height: 100vh; background: #F6F7F8">
      <div style="background: #0F1B2D; color: #FFFFFF; font-size: 14px; line-height: 1.5; text-align: center; padding: 10px 16px">
        Preview. Only the first step works so far.
      </div>
      <Header step={step} />
      {step === "Upload" ? (
        <Upload
          files={files}
          setFiles={setFiles}
          onContinue={() => {
            send({ e: "review" });
            setStep("Review");
          }}
        />
      ) : (
        <main style="max-width: 760px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
          <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Check the numbers</h1>
          <p style="margin: 0; font-size: 16px; line-height: 1.5; color: #46515F">
            This step is being built. {read.length === 1 ? "1 return was" : `${read.length} returns were`} read.
          </p>
          <div>
            <button
              type="button"
              onClick={() => setStep("Upload")}
              style="min-height: 48px; padding: 0 22px; background: #FFFFFF; color: #0F1B2D; border: 1px solid #0F1B2D; border-radius: 8px; font: 600 16px Inter, system-ui, sans-serif; cursor: pointer"
            >
              Back to your files
            </button>
          </div>
        </main>
      )}
    </div>
  );
}

import { render } from "preact";
import { App } from "./App";
import { startReader } from "./openPdf";

// Everything the check needs to read a return is fetched now, so it goes on working with the internet switched off.
startReader();

render(<App />, document.getElementById("app")!);

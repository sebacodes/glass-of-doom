import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { applyThemeCssVars } from "./theme";

applyThemeCssVars();

createRoot(document.getElementById("root")!).render(<App />);

import React from "react";
import ReactDOM from "react-dom/client";
import { initLocalDb } from "./lib/localdb";
import { installEnterGuard } from "./lib/keys";
import App from "./App";
import { AuthProvider } from "./lib/auth";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./index.css";

installEnterGuard();

const root = ReactDOM.createRoot(document.getElementById("root")!);
// learning content ships with the app; load it before the first screen
initLocalDb()
  .then(() => root.render(<React.StrictMode><ErrorBoundary><AuthProvider><App /></AuthProvider></ErrorBoundary></React.StrictMode>))
  .catch((e) => root.render(<div style={{ padding: 32, fontFamily: "sans-serif" }}><h1>Nie udało się wczytać aplikacji</h1><p>{String(e)}</p><button onClick={() => location.reload()}>Odśwież</button></div>));

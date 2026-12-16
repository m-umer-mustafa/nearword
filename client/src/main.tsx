import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MotionConfig } from "motion/react";
import "./index.css";
import Home from "./pages/Home";
import Room from "./pages/Room";
import Daily from "./pages/Daily";
import { installAiKeyFetch } from "./lib/aiKey";

installAiKeyFetch();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/room/:code" element={<Room />} />
          <Route path="/daily" element={<Daily />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);

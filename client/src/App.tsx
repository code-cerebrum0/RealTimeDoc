import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./Home";
import TextEditor from "./TextEditor";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/documents/:id" element={<TextEditor />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}
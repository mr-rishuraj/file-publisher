import { useState } from "react";
import PdfPublisher from "./components/PdfPublisher";
import ImagePublisher from "./components/ImagePublisher";
import DocPublisher from "./components/DocPublisher";

const TABS = [
  { id: "pdf", label: "PDF" },
  { id: "image", label: "Image" },
  { id: "doc", label: "Doc" },
];

function App() {
  const [activeTab, setActiveTab] = useState("pdf");

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="px-8 pt-6">
        <div className="mx-auto flex max-w-xl gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "pdf" && <PdfPublisher />}
      {activeTab === "image" && <ImagePublisher />}
      {activeTab === "doc" && <DocPublisher />}
    </div>
  );
}

export default App;
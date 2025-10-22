import React, { useState } from 'react';
import { SceneAnalyzer } from './components/SceneAnalyzer';
import { CharacterPromptGenerator } from './components/CharacterPromptGenerator';
import { AnalysisResult } from './types';

type Tab = 'scene' | 'character';

export interface CostumeColorState {
  male: string;
  female: string;
  child: string;
}

export type CharacterFiles = { [key: string]: File | undefined };

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('scene');

  // State for SceneAnalyzer
  const [sceneFiles, setSceneFiles] = useState<File[]>([]);
  const [sceneAnalysisResult, setSceneAnalysisResult] = useState<AnalysisResult | null>(null);
  const [sceneRawMarkdown, setSceneRawMarkdown] = useState<string>('');
  const [sceneIsLoading, setSceneIsLoading] = useState<boolean>(false);
  const [sceneError, setSceneError] = useState<string | null>(null);

  // State for SceneAnalyzer's image generation (now managed inside the component)
  const [generatedImage, setGeneratedImage] = useState<string[]>([]);

  // State for CharacterPromptGenerator
  const [charImageFiles, setCharImageFiles] = useState<File[]>([]);
  const [charTransformation, setCharTransformation] = useState('');
  const [charPromptResults, setCharPromptResults] = useState<string[]>([]);
  const [charIsLoading, setCharIsLoading] = useState(false);
  const [charError, setCharError] = useState<string | null>(null);


  const TabButton: React.FC<{ tabId: Tab; currentTab: Tab; onClick: (tabId: Tab) => void; children: React.ReactNode }> = ({ tabId, currentTab, onClick, children }) => {
    const isActive = tabId === currentTab;
    return (
      <button
        onClick={() => onClick(tabId)}
        className={`px-4 py-2 text-sm font-medium rounded-md transition-colors duration-200 ${
          isActive
            ? 'bg-indigo-600 text-white'
            : 'text-gray-300 hover:bg-gray-700'
        }`}
      >
        {children}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-7xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
            Trợ lý Sáng tạo Nội dung
          </h1>
          <p className="mt-4 text-lg text-gray-400 max-w-3xl mx-auto">
            Công cụ AI mạnh mẽ để phân tích cảnh và tạo prompt nhân vật chi tiết.
          </p>
        </header>

        <nav className="flex justify-center mb-8">
          <div className="flex space-x-2 bg-gray-800 p-1.5 rounded-lg">
            <TabButton tabId="scene" currentTab={activeTab} onClick={setActiveTab}>
              Phân tích Cảnh
            </TabButton>
            <TabButton tabId="character" currentTab={activeTab} onClick={setActiveTab}>
              Tạo Prompt Nhân vật
            </TabButton>
          </div>
        </nav>

        <main>
          <div style={{ display: activeTab === 'scene' ? 'block' : 'none' }}>
            <SceneAnalyzer
              files={sceneFiles}
              setFiles={setSceneFiles}
              analysisResult={sceneAnalysisResult}
              setAnalysisResult={setSceneAnalysisResult}
              rawMarkdown={sceneRawMarkdown}
              setRawMarkdown={setSceneRawMarkdown}
              isLoading={sceneIsLoading}
              setIsLoading={setSceneIsLoading}
              error={sceneError}
              setError={setSceneError}
              generatedImage={generatedImage}
              setGeneratedImage={setGeneratedImage}
            />
          </div>
          <div style={{ display: activeTab === 'character' ? 'block' : 'none' }}>
            <CharacterPromptGenerator
              imageFiles={charImageFiles}
              setImageFiles={setCharImageFiles}
              transformation={charTransformation}
              setTransformation={setCharTransformation}
              promptResults={charPromptResults}
              setPromptResults={setCharPromptResults}
              isLoading={charIsLoading}
              // FIX: Pass the correct state setter 'setCharIsLoading' to the 'setIsLoading' prop.
              setIsLoading={setCharIsLoading}
              error={charError}
              setError={setCharError}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
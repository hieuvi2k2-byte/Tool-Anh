import React, { useState, useCallback } from 'react';
import { generateCharacterPrompts, generateCharacterImageFromPrompt, rewritePromptWithCostumeChange } from '../services/geminiService';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { ImageUploader } from './ImageUploader';
import { CostumeColorState } from '../App';
import { RefreshIcon } from './icons/RefreshIcon';
import { PencilIcon } from './icons/PencilIcon';
import { CheckIcon } from './icons/CheckIcon';


interface CharacterPromptGeneratorProps {
  imageFiles: File[];
  setImageFiles: React.Dispatch<React.SetStateAction<File[]>>;
  transformation: string;
  setTransformation: React.Dispatch<React.SetStateAction<string>>;
  promptResults: string[];
  setPromptResults: React.Dispatch<React.SetStateAction<string[]>>;
  isLoading: boolean;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  error: string | null;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
}

interface PromptCardProps {
  prompt: string;
  characterNumber: number;
  costumeMod: string;
  onCostumeModChange: (newMod: string) => void;
  onPromptChange: (newPrompt: string) => void;
}

const PromptCard: React.FC<PromptCardProps> = ({ prompt, characterNumber, costumeMod, onCostumeModChange, onPromptChange }) => {
    const [copied, setCopied] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [generationError, setGenerationError] = useState<string | null>(null);
    const [zoomedImageSrc, setZoomedImageSrc] = useState<string | null>(null);
    const [rewrittenPrompt, setRewrittenPrompt] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);


    const handleCopy = () => {
        navigator.clipboard.writeText(prompt);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleGenerateImage = useCallback(async () => {
      setIsGenerating(true);
      setGeneratedImage(null);
      setGenerationError(null);
      setRewrittenPrompt(null); // Clear previous rewritten prompt

      try {
        let finalPrompt = prompt;

        // If there's a costume modification, rewrite the prompt first
        if (costumeMod && costumeMod.trim()) {
          const newPrompt = await rewritePromptWithCostumeChange(prompt, costumeMod.trim());
          setRewrittenPrompt(newPrompt); // Store for display
          finalPrompt = newPrompt;
        }

        // Generate the image using the final (possibly rewritten) prompt
        const imageData = await generateCharacterImageFromPrompt(finalPrompt);
        const imageUrl = `data:image/jpeg;base64,${imageData}`;
        setGeneratedImage(imageUrl);

      } catch (e) {
        console.error(e);
        setGenerationError('Đã xảy ra lỗi khi tạo ảnh.');
      } finally {
        setIsGenerating(false);
      }
    }, [prompt, costumeMod]);

    return (
      <>
        {/* Zoomed Image Modal */}
        {zoomedImageSrc && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4 cursor-pointer" 
            onClick={() => setZoomedImageSrc(null)}
          >
            <img 
              src={zoomedImageSrc} 
              alt="Zoomed view" 
              className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
             <button 
                  onClick={() => setZoomedImageSrc(null)}
                  className="absolute top-5 right-5 text-white text-4xl font-bold leading-none hover:text-gray-300 transition-colors"
                  aria-label="Close zoomed image"
              >
                  &times;
              </button>
          </div>
        )}

        <div className="bg-gray-900/50 rounded-lg border border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-x-4 items-start">
            {/* Left Column: Prompt & Controls */}
            <div className="p-4 flex flex-col h-full">
              <div className="flex justify-between items-center mb-2">
                  <h4 className="font-semibold text-indigo-300">Nhân vật {characterNumber}</h4>
                  <div className="flex items-center space-x-2">
                    <button
                        onClick={() => setIsEditing(!isEditing)}
                        className="flex items-center space-x-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium py-1.5 px-3 rounded-md transition-colors text-xs"
                    >
                        {isEditing ? <CheckIcon className="w-3 h-3" /> : <PencilIcon className="w-3 h-3" />}
                        <span>{isEditing ? 'Xong' : 'Sửa'}</span>
                    </button>
                    <button
                        onClick={handleCopy}
                        className="flex items-center space-x-2 bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium py-1.5 px-3 rounded-md transition-colors text-xs"
                    >
                        <ClipboardIcon />
                        <span>{copied ? 'Đã sao chép!' : 'Sao chép'}</span>
                    </button>
                  </div>
              </div>
              
              <div className="relative flex-grow mb-4">
                {isEditing ? (
                    <textarea
                        value={prompt}
                        onChange={(e) => onPromptChange(e.target.value)}
                        className="w-full min-h-[120px] bg-gray-800 border border-indigo-500 rounded-md p-2.5 text-gray-300 font-mono text-sm resize-y focus:outline-none"
                        autoFocus
                    />
                ) : (
                    <p className="text-gray-300 whitespace-pre-wrap leading-relaxed font-mono text-sm">{prompt}</p>
                )}
              </div>
              
              {isGenerating && costumeMod.trim() && !rewrittenPrompt && (
                  <div className="my-2 p-2 bg-gray-800 rounded-md text-center text-sm text-yellow-400">
                      <p>Đang viết lại prompt với trang phục mới...</p>
                  </div>
              )}

              {rewrittenPrompt && (
                  <div className="my-3 p-3 bg-gray-800 border border-gray-600 rounded-md">
                      <h5 className="text-xs font-semibold text-green-400 mb-1">Prompt đã chỉnh sửa & sử dụng để tạo ảnh:</h5>
                      <p className="text-gray-300 whitespace-pre-wrap font-mono text-xs leading-relaxed">{rewrittenPrompt}</p>
                  </div>
              )}

              <div className="mt-2 mb-4">
                  <label htmlFor={`costume-mod-${characterNumber}`} className="block text-sm font-medium text-gray-300 mb-1">
                      Chỉnh sửa trang phục (tùy chọn)
                  </label>
                  <input
                      id={`costume-mod-${characterNumber}`}
                      type="text"
                      value={costumeMod}
                      onChange={(e) => onCostumeModChange(e.target.value)}
                      placeholder="Ví dụ: váy đỏ, áo khoác da đen"
                      className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition text-sm"
                  />
              </div>
              
              <button
                onClick={handleGenerateImage}
                disabled={isGenerating}
                className="w-full mt-auto bg-green-600 text-white font-semibold py-2 px-3 rounded-md shadow-sm hover:bg-green-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors text-sm flex items-center justify-center"
              >
                {isGenerating ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    Đang tạo...
                  </>
                ) : 'Tạo ảnh (9:16)'}
              </button>
            </div>
            
            {/* Right Column: Image Display */}
            <div className="p-4 pl-0">
              <div className="aspect-[9/16] w-full bg-gray-900 rounded-lg flex items-center justify-center text-center p-2 border border-gray-700">
                {isGenerating && (
                    <div className="flex flex-col items-center justify-center">
                       <div className="w-8 h-8 border-2 border-t-transparent border-green-500 rounded-full animate-spin"></div>
                       <p className="text-xs mt-2 text-gray-400">Đang tạo ảnh...</p>
                    </div>
                )}
                {generationError && !isGenerating && (
                  <div className="text-red-400 text-sm p-2">
                    <p>{generationError}</p>
                    <button onClick={handleGenerateImage} className="text-xs bg-gray-600 hover:bg-gray-500 text-white font-medium py-1 px-2 rounded-md transition-colors mt-2 flex items-center mx-auto">
                        <RefreshIcon className="w-3 h-3 mr-1"/> Thử lại
                    </button>
                  </div>
                )}
                {generatedImage && !isGenerating && (
                   <img 
                      src={generatedImage} 
                      alt={`Generated Character ${characterNumber}`}
                      className="w-full h-full object-contain rounded-md cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => setZoomedImageSrc(generatedImage)}
                    />
                )}
                {!generatedImage && !isGenerating && !generationError && (
                  <p className="text-gray-500 text-sm">Ảnh tạo ra sẽ hiển thị ở đây</p>
                )}
              </div>
            </div>
        </div>
      </>
    );
};

export function CharacterPromptGenerator({
  imageFiles,
  setImageFiles,
  transformation,
  setTransformation,
  promptResults,
  setPromptResults,
  isLoading,
  setIsLoading,
  error,
  setError,
}: CharacterPromptGeneratorProps) {

  const [individualCostumeMods, setIndividualCostumeMods] = useState<string[]>([]);

  const handleFilesSelected = (selectedFiles: File[]) => {
    setPromptResults([]); 
    if (selectedFiles.length > 3) {
      setError("Vui lòng chỉ chọn tối đa 3 ảnh.");
      setImageFiles([]);
    } else {
      setError(null);
      setImageFiles(selectedFiles);
    }
  };

  const handleGenerate = useCallback(async () => {
    if (imageFiles.length === 0) {
      setError('Vui lòng tải lên ít nhất 1 ảnh nhân vật.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setPromptResults([]);

    try {
      const results = await generateCharacterPrompts(imageFiles, transformation);
      setPromptResults(results);
      setIndividualCostumeMods(results.map(() => '')); // Initialize mods for each prompt
    } catch (e) {
      console.error(e);
      setError('Đã xảy ra lỗi khi tạo prompt. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  }, [imageFiles, transformation, setError, setIsLoading, setPromptResults]);

  const handleCostumeModChange = (index: number, newMod: string) => {
      setIndividualCostumeMods(prev => {
        const newMods = [...prev];
        newMods[index] = newMod;
        return newMods;
      });
  };

  const handlePromptChange = (index: number, newPrompt: string) => {
    setPromptResults(prev => {
        const newPrompts = [...prev];
        newPrompts[index] = newPrompt;
        return newPrompts;
    });
  };
  
  const renderResult = () => {
    const CenteredMessage: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = 'text-gray-500' }) => (
      <div className="flex-grow flex items-center justify-center">
        <p className={`text-center ${className}`}>{children}</p>
      </div>
    );
    
    if (isLoading) {
      return (
        <div className="flex-grow flex flex-col items-center justify-center">
          <div className="w-12 h-12 border-4 border-t-transparent border-indigo-500 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-400">AI đang sáng tạo, vui lòng chờ trong giây lát...</p>
        </div>
      );
    }

    if (error && promptResults.length === 0) {
        return <CenteredMessage className="text-red-400">{error}</CenteredMessage>;
    }

    if (promptResults.length > 0) {
      return (
        <div className="space-y-4 p-2">
            {promptResults.map((prompt, index) => (
                <PromptCard 
                  key={index} 
                  prompt={prompt} 
                  characterNumber={index + 1}
                  costumeMod={individualCostumeMods[index] || ''}
                  onCostumeModChange={(newMod) => handleCostumeModChange(index, newMod)}
                  onPromptChange={(newPrompt) => handlePromptChange(index, newPrompt)}
                />
            ))}
        </div>
      );
    }

    return <CenteredMessage>Các prompt cho từng nhân vật sẽ hiển thị ở đây.</CenteredMessage>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Control Panel */}
      <div className="lg:col-span-1 bg-gray-800/50 rounded-2xl p-6 border border-gray-700 backdrop-blur-sm flex flex-col space-y-6">
        <div>
            <h3 className="text-lg font-semibold text-indigo-300 mb-2">1. Tải ảnh nhân vật (1-3 ảnh)</h3>
            <ImageUploader
                onFilesSelected={handleFilesSelected}
                files={imageFiles}
                id="character-prompt-upload"
                fileTypeDescription="Chọn từ 1 đến 3 tệp hình ảnh (PNG, JPG, v.v.)"
            />
        </div>
        
        <div>
            <h3 className="text-lg font-semibold text-indigo-300 mb-2">2. Biến đổi nhân vật <span className="text-gray-400 font-normal text-sm">(Không bắt buộc)</span></h3>
            <p className="text-sm text-gray-400 mb-2">Nhập yêu cầu cho từng nhân vật nếu có nhiều người.</p>
            <input
                type="text"
                value={transformation}
                onChange={(e) => setTransformation(e.target.value)}
                placeholder="Ví dụ: người phụ nữ thành yêu tinh"
                className="w-full bg-gray-900/50 border border-gray-600 text-gray-200 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
            />
        </div>

         {error && <p className="text-red-400 text-sm -mt-2">{error}</p>}
        <button
            onClick={handleGenerate}
            disabled={imageFiles.length === 0 || isLoading}
            className="w-full bg-indigo-600 text-white font-semibold py-3 px-4 rounded-lg shadow-md hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 ease-in-out flex items-center justify-center text-lg mt-auto"
        >
            {isLoading ? (
            <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Đang tạo Prompt...
            </>
            ) : `Tạo Prompt Nhân vật`}
        </button>
      </div>
      {/* Result Panel */}
      <div className="lg:col-span-2 bg-gray-800/50 rounded-2xl p-6 border border-gray-700 backdrop-blur-sm flex flex-col">
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-semibold text-white">3. Prompt & Tạo ảnh Nhân vật</h2>
        </div>
        <div className="bg-gray-900/50 rounded-lg min-h-[360px] border border-gray-700 overflow-y-auto flex flex-col">
            {renderResult()}
        </div>
      </div>
    </div>
  );
}
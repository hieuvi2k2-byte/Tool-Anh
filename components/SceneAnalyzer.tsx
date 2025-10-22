import React, { useCallback, useState } from 'react';
import { ImageUploader } from './ImageUploader';
import { analyzeImages, generateImageWithNewCharacters } from '../services/geminiService';
import { AnalysisResult } from '../types';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { RefreshIcon } from './icons/RefreshIcon';
import { PencilIcon } from './icons/PencilIcon';
import { CharacterFiles } from '../App';


interface SceneAnalyzerProps {
  files: File[];
  setFiles: React.Dispatch<React.SetStateAction<File[]>>;
  analysisResult: AnalysisResult | null;
  setAnalysisResult: React.Dispatch<React.SetStateAction<AnalysisResult | null>>;
  rawMarkdown: string;
  setRawMarkdown: React.Dispatch<React.SetStateAction<string>>;
  isLoading: boolean;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  error: string | null;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
  generatedImage: string[];
  setGeneratedImage: React.Dispatch<React.SetStateAction<string[]>>;
}

interface ModificationPrompts {
  A?: string;
  B?: string;
  C?: string;
  D?: string;
  general?: string;
}

type PerSceneCharacterFiles = { [rowIndex: number]: CharacterFiles };

export function SceneAnalyzer({
  files,
  setFiles,
  analysisResult,
  setAnalysisResult,
  rawMarkdown,
  setRawMarkdown,
  isLoading,
  setIsLoading,
  error,
  setError,
  generatedImage,
  setGeneratedImage,
}: SceneAnalyzerProps) {

  const [copied, setCopied] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [individualLoading, setIndividualLoading] = useState<Record<number, boolean>>({});
  const [zoomedImageSrc, setZoomedImageSrc] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [modificationPrompts, setModificationPrompts] = useState<ModificationPrompts>({});
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; cellIndex: number } | null>(null);
  const [perSceneRefCharFiles, setPerSceneRefCharFiles] = useState<PerSceneCharacterFiles>({});


  const handleFilesSelected = (selectedFiles: File[]) => {
    if (selectedFiles.length > 20) {
        setError("Vui lòng chỉ chọn tối đa 20 ảnh.");
        setFiles([]);
    } else {
        setError(null);
        setFiles(selectedFiles);
        setAnalysisResult(null);
        setRawMarkdown('');
        // Also clear generation state
        setPerSceneRefCharFiles({});
        setGeneratedImage([]);
        setGenerationError(null);
    }
  };
  
  const parseMarkdownTable = (markdown: string): AnalysisResult => {
      const cleanMarkdown = markdown.trim().replace(/^```(markdown)?\s*|```\s*$/g, '').trim();
      const lines = cleanMarkdown.split('\n');

      let separatorIndex = lines.findIndex(line => line.includes('---') && line.includes('|'));
      if (separatorIndex <= 0) {
          return { headers: [], rows: [] };
      }
      const headerLine = lines[separatorIndex - 1];

      const headers = headerLine.split('|').map(h => h.trim()).filter(Boolean);
      const numColumns = headers.length;
      if (numColumns === 0) return { headers: [], rows: [] };

      const rows: string[][] = [];
      let currentRow: string[] = [];
      
      for (let i = separatorIndex + 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // A new row should start and end with a pipe
        if (line.startsWith('|') && line.endsWith('|')) {
            if (currentRow.length > 0) {
                // Before pushing the completed row, ensure it has the correct number of columns
                while (currentRow.length < numColumns) {
                    currentRow.push('');
                }
                rows.push(currentRow);
            }
            // Start a new row
            currentRow = line.slice(1, -1).split('|').map(c => c.trim());
        } else if (currentRow.length > 0) {
            // This is a continuation of the last cell of the current row
            currentRow[currentRow.length - 1] += '\n' + line;
        }
      }
      if (currentRow.length > 0) {
        while (currentRow.length < numColumns) {
            currentRow.push('');
        }
        rows.push(currentRow);
      }
      
      return { headers, rows };
  };

  const handleAnalyze = useCallback(async () => {
    if (files.length < 1 || files.length > 20) {
      setError('Vui lòng chọn từ 1 đến 20 ảnh để phân tích.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);
    setGeneratedImage([]); // Clear previous image when re-analyzing
    
    try {
      const result = await analyzeImages(files);
      setRawMarkdown(result);
      setAnalysisResult(parseMarkdownTable(result));
    } catch (e) {
      console.error(e);
      setError('Đã xảy ra lỗi khi phân tích hình ảnh. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  }, [files, setError, setIsLoading, setAnalysisResult, setRawMarkdown, setGeneratedImage]);

  const handlePerSceneFileSelected = (rowIndex: number, character: string, selectedFiles: File[]) => {
    setGeneratedImage(prev => {
        const newImages = [...prev];
        if (newImages[rowIndex]) {
            newImages[rowIndex] = ''; // Clear previous result for this row if char is changed
        }
        return newImages;
    });
    setGenerationError(null);
    if (selectedFiles.length > 0) {
        setPerSceneRefCharFiles(prev => ({
            ...prev,
            [rowIndex]: {
                ...(prev[rowIndex] || {}),
                [character]: selectedFiles[0],
            },
        }));
    }
  };

  const handleClearPerSceneFile = (rowIndex: number, character: string) => {
    setPerSceneRefCharFiles(prev => {
        const newSceneFiles = { ...(prev[rowIndex] || {}) };
        delete newSceneFiles[character];
        return {
            ...prev,
            [rowIndex]: newSceneFiles,
        };
    });
  };
  
  const handleGenerateSingleImage = useCallback(async (index: number) => {
    const sceneCharFiles = perSceneRefCharFiles[index] || {};
    // FIX: Using Object.keys().forEach to build the validRefCharFiles object.
    // This avoids potential type inference issues with Object.entries().reduce().
    const validRefCharFiles: Record<string, File> = {};
    Object.keys(sceneCharFiles).forEach((key) => {
      const file = sceneCharFiles[key];
      if (file) {
        validRefCharFiles[key] = file;
      }
    });

    if (!analysisResult || !analysisResult.rows[index] || Object.keys(validRefCharFiles).length === 0) {
      setGenerationError("Vui lòng tải lên ít nhất một ảnh nhân vật cho cảnh này.");
      return;
    }

    setIndividualLoading(prev => ({ ...prev, [index]: true }));
    setGenerationError(null);

    try {
      const row = analysisResult.rows[index];
      const sanitizedRow = row.map(cell => cell.replace(/\n/g, '<br>'));
      const singleSceneMarkdown = `| ${analysisResult.headers.join(' | ')} |\n| ${analysisResult.headers.map(() => '---').join(' | ')} |\n| ${sanitizedRow.join(' | ')} |`;
      
      const imageData = await generateImageWithNewCharacters(validRefCharFiles, singleSceneMarkdown);
      const imageUrl = `data:image/png;base64,${imageData}`;

      setGeneratedImage(prevImages => {
        const newImages = [...prevImages];
        newImages[index] = imageUrl;
        return newImages;
      });

    } catch (e) {
      console.error(e);
      setGenerationError(`Lỗi khi tạo ảnh cho cảnh ${index + 1}.`);
    } finally {
      setIndividualLoading(prev => ({ ...prev, [index]: false }));
    }
  }, [analysisResult, perSceneRefCharFiles, setGeneratedImage, setGenerationError]);


  const handleCloseEditModal = () => {
    setEditingIndex(null);
    setModificationPrompts({});
  };

  const handleOpenEditModal = (index: number) => {
    setEditingIndex(index);
  };
  
  const handlePromptChange = (key: string, value: string) => {
    setModificationPrompts(prev => ({
        ...prev,
        [key]: value,
    }));
  };

  const handleRegenerateSingleImage = useCallback(async (index: number) => {
    const sceneCharFiles = perSceneRefCharFiles[index] || {};
    // FIX: Using Object.keys().forEach to build the validRefCharFiles object.
    // This avoids potential type inference issues with Object.entries().reduce().
    const validRefCharFiles: Record<string, File> = {};
    Object.keys(sceneCharFiles).forEach((key) => {
      const file = sceneCharFiles[key];
      if (file) {
        validRefCharFiles[key] = file;
      }
    });
    
    if (!analysisResult || !analysisResult.rows[index] || Object.keys(validRefCharFiles).length === 0) {
      setGenerationError("Dữ liệu cảnh hoặc ảnh nhân vật không hợp lệ để tạo lại.");
      return;
    }
    
    const constructedPrompt = Object.entries(modificationPrompts)
      .filter(([, value]) => value && (value as string).trim())
      .map(([key, value]) => {
        if (key === 'general') {
            return `Đối với bối cảnh chung: ${(value as string).trim()}`;
        }
        return `Đối với Nhân vật ${key.toUpperCase()}: ${(value as string).trim()}`;
      })
      .join('. ');

    handleCloseEditModal();
    setIndividualLoading(prev => ({ ...prev, [index]: true }));
    setGenerationError(null);

    try {
      const row = analysisResult.rows[index];
      const sanitizedRow = row.map(cell => cell.replace(/\n/g, '<br>'));
      const singleSceneMarkdown = `| ${analysisResult.headers.join(' | ')} |\n| ${analysisResult.headers.map(() => '---').join(' | ')} |\n| ${sanitizedRow.join(' | ')} |`;
      
      const imageData = await generateImageWithNewCharacters(validRefCharFiles, singleSceneMarkdown, constructedPrompt);
      const imageUrl = `data:image/png;base64,${imageData}`;

      setGeneratedImage(prevImages => {
        const newImages = [...prevImages];
        newImages[index] = imageUrl;
        return newImages;
      });

    } catch (e) {
      console.error(e);
      setGenerationError(`Lỗi khi tạo lại ảnh cho cảnh ${index + 1}.`);
    } finally {
      setIndividualLoading(prev => ({ ...prev, [index]: false }));
    }
  }, [analysisResult, perSceneRefCharFiles, modificationPrompts, setGeneratedImage, setGenerationError]);


  const handleCopy = () => {
    navigator.clipboard.writeText(rawMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  const isMultilineColumn = (header: string) => {
    const multilineHeaders = ['Nhân vật', 'Bối cảnh & Kỹ thuật'];
    return multilineHeaders.some(h => header.includes(h));
  };
  
  const handleCellChange = (e: React.ChangeEvent<HTMLTextAreaElement>, rowIndex: number, cellIndex: number) => {
    if (!analysisResult) return;
    const newRows = analysisResult.rows.map((row, rIdx) => {
        if (rIdx === rowIndex) {
            return row.map((cell, cIdx) => (cIdx === cellIndex ? e.target.value : cell));
        }
        return row;
    });
    setAnalysisResult({ ...analysisResult, rows: newRows });
  };

  const handleCellBlur = () => {
      setEditingCell(null);
  };

  const renderResultTable = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
          <div className="w-12 h-12 border-4 border-t-transparent border-indigo-500 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-400">AI đang phân tích, vui lòng chờ trong giây lát...</p>
        </div>
      );
    }
    
    if (error && !analysisResult) {
       return <p className="text-red-400 text-center">{error}</p>
    }

    if (analysisResult && analysisResult.rows.length > 0) {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-300 table-auto">
            <thead className="text-xs text-indigo-300 uppercase bg-gray-700/50">
              <tr>
                {analysisResult.headers.map((header, index) => (
                  <th key={index} scope="col" className="px-4 py-3 whitespace-nowrap">
                    {header}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3 whitespace-nowrap w-80">
                  Tùy chỉnh & Tạo ảnh
                </th>
              </tr>
            </thead>
            <tbody>
              {analysisResult.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b border-gray-700 hover:bg-gray-700/40">
                  {row.map((cell, cellIndex) => {
                    const header = analysisResult.headers[cellIndex] || '';
                    const isEditing = editingCell?.rowIndex === rowIndex && editingCell?.cellIndex === cellIndex;
                    const isEditable = cellIndex > 0; // Don't edit first column (image name)

                    return (
                      <td 
                        key={cellIndex} 
                        className={`px-4 py-3 align-top ${isMultilineColumn(header) ? 'whitespace-pre-wrap' : ''} relative group ${isEditable ? 'cursor-pointer' : ''}`}
                        onDoubleClick={() => isEditable && setEditingCell({ rowIndex, cellIndex })}
                      >
                         {isEditing ? (
                            <textarea
                                value={cell}
                                onChange={(e) => handleCellChange(e, rowIndex, cellIndex)}
                                onBlur={handleCellBlur}
                                autoFocus
                                className="absolute inset-0 w-full h-full bg-gray-600 text-white p-3 border-2 border-indigo-500 rounded-md resize-none focus:outline-none z-10"
                                onInput={(e) => {
                                    const target = e.target as HTMLTextAreaElement;
                                    target.style.height = 'auto';
                                    target.style.height = `${target.scrollHeight}px`;
                                }}
                            />
                        ) : (
                            <>
                                {cell}
                                {isEditable && (
                                  <div className="absolute top-2 right-2 p-1.5 bg-gray-900 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                      <PencilIcon className="w-3 h-3 text-gray-400" />
                                  </div>
                                )}
                            </>
                        )}
                      </td>
                    )
                  })}

                  {/* Per-Scene Customization & Generation Column */}
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-col gap-4 w-full">
                        {(() => {
                            const allCharacters = ['A', 'B', 'C', 'D'];
                            const sceneFiles = perSceneRefCharFiles[rowIndex] || {};
                            const hasUploadedFiles = Object.values(sceneFiles).some(file => !!file);

                            return (
                                <>
                                    <div className="grid grid-cols-2 gap-2">
                                        {allCharacters.map(char => (
                                            <div key={char} className="relative">
                                                <h4 className="text-xs font-medium text-gray-300 mb-1 text-center">NV {char}</h4>
                                                {sceneFiles[char] && (
                                                    <button 
                                                        onClick={() => handleClearPerSceneFile(rowIndex, char)} 
                                                        className="absolute top-5 right-1 z-10 p-1 bg-gray-900/70 rounded-full text-white hover:bg-red-500 transition-colors"
                                                        aria-label={`Xóa nhân vật ${char} cho cảnh ${rowIndex + 1}`}
                                                    >
                                                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"></path></svg>
                                                    </button>
                                                )}
                                                <ImageUploader 
                                                    onFilesSelected={(files) => handlePerSceneFileSelected(rowIndex, char, files)}
                                                    files={sceneFiles[char] ? [sceneFiles[char]!] : []}
                                                    id={`scene-${rowIndex}-char-upload-${char}`}
                                                    fileTypeDescription={`Ảnh NV ${char}`}
                                                    size="small"
                                                    multiple={false}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                    <button
                                        onClick={() => handleGenerateSingleImage(rowIndex)}
                                        disabled={!hasUploadedFiles || !!individualLoading[rowIndex]}
                                        className="w-full bg-green-600 text-white font-semibold py-2 px-3 rounded-md shadow-sm hover:bg-green-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors text-sm"
                                    >
                                        {individualLoading[rowIndex] ? 'Đang tạo...' : 'Tạo cảnh này'}
                                    </button>
                                </>
                            );
                        })()}
                        
                        {/* Image Result Display */}
                        <div className="w-full">
                            {generatedImage[rowIndex] ? (
                                <div className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700 flex flex-col group w-full">
                                    <div 
                                        className="aspect-video bg-gray-900 relative flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
                                        onClick={() => setZoomedImageSrc(generatedImage[rowIndex])}
                                        aria-label={`Phóng to ảnh cảnh ${rowIndex + 1}`}
                                    >
                                        <img src={generatedImage[rowIndex]} alt={`Generated Scene ${rowIndex + 1}`} className="w-full h-full object-contain" />
                                    </div>
                                    <div className="p-2 bg-gray-800/50 flex items-center justify-end space-x-2">
                                        <button
                                            onClick={() => handleOpenEditModal(rowIndex)}
                                            disabled={!!individualLoading[rowIndex]}
                                            className="text-xs bg-gray-600 hover:bg-gray-500 text-white font-medium py-1.5 px-3 rounded-md transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center"
                                        >
                                            <RefreshIcon className="w-3 h-3 mr-1.5" />
                                            Sửa
                                        </button>
                                    </div>
                                </div>
                            ) : individualLoading[rowIndex] ? (
                               <div className="aspect-video bg-gray-900 rounded-lg flex flex-col items-center justify-center text-center">
                                   <div className="w-8 h-8 border-2 border-t-transparent border-green-500 rounded-full animate-spin"></div>
                                   <p className="text-xs mt-2 text-gray-400">Đang tạo...</p>
                               </div>
                            ) : null}
                        </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    
    return null;
  };

  return (
    <div className="flex flex-col gap-8">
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
            onClick={(e) => e.stopPropagation()} // Prevent closing modal when clicking on the image itself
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

      {/* Edit Image Modal */}
      {editingIndex !== null && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4"
          onClick={handleCloseEditModal}
        >
          <div 
            className="bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-lg border border-gray-600"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-semibold text-white mb-2">Chỉnh sửa Cảnh {editingIndex + 1}</h3>
            <p className="text-gray-400 mb-5 text-sm">Nhập yêu cầu chỉnh sửa chi tiết. Bỏ trống các ô không cần thay đổi.</p>
            
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                {['A', 'B', 'C', 'D'].map(charKey => (
                    <div key={charKey}>
                        <label htmlFor={`prompt-char-${charKey}`} className="block text-sm font-medium text-indigo-300 mb-1.5">
                            Nhân vật {charKey}
                        </label>
                        <input
                            id={`prompt-char-${charKey}`}
                            type="text"
                            value={modificationPrompts[charKey as keyof ModificationPrompts] || ''}
                            onChange={(e) => handlePromptChange(charKey, e.target.value)}
                            placeholder={`Yêu cầu cho Nhân vật ${charKey}...`}
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2.5 text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                        />
                    </div>
                ))}

                {/* Input for general/background */}
                <div>
                    <label htmlFor="prompt-general" className="block text-sm font-medium text-gray-300 mb-1.5">
                        Chỉnh sửa chung / Bối cảnh
                    </label>
                    <textarea
                      id="prompt-general"
                      value={modificationPrompts.general || ''}
                      onChange={(e) => handlePromptChange('general', e.target.value)}
                      placeholder="Ví dụ: thay đổi thời tiết thành mưa, thêm một cái cây..."
                      className="w-full h-24 bg-gray-900 border border-gray-600 rounded-md p-3 text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                      aria-label="General modification prompt"
                    />
                </div>
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={handleCloseEditModal}
                className="py-2 px-4 bg-gray-600 hover:bg-gray-500 text-white font-semibold rounded-md transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={() => handleRegenerateSingleImage(editingIndex)}
                className="py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-md transition-colors"
              >
                Tạo lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Scene Upload and Analysis */}
      <div className="bg-gray-800/50 rounded-2xl p-6 border border-gray-700 backdrop-blur-sm">
        <h2 className="text-2xl font-semibold mb-4 text-white">1. Tải và Phân tích Cảnh</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2">
                 <ImageUploader 
                    onFilesSelected={handleFilesSelected}
                    files={files}
                    id="scene-analyzer-upload"
                    fileTypeDescription="Chọn từ 1 đến 20 tệp hình ảnh (PNG, JPG, v.v.)"
                    notes="Các ảnh nên được sắp xếp theo thứ tự."
                  />
            </div>
            <div className="flex flex-col justify-start h-full space-y-4">
                <button
                    onClick={handleAnalyze}
                    disabled={files.length < 1 || files.length > 20 || isLoading}
                    className="w-full bg-indigo-600 text-white font-semibold py-3 px-4 rounded-lg shadow-md hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 ease-in-out flex items-center justify-center text-lg h-24"
                  >
                    {isLoading ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Đang phân tích...
                      </>
                    ) : `Phân tích ${files.length} Cảnh`}
                  </button>
                  {error && !isLoading && files.length > 0 && <p className="text-red-400 text-sm text-center">{error}</p>}
            </div>
        </div>
      </div>
      
      {/* Step 2: Results and Generation */}
      {(isLoading || analysisResult) && (
        <div className="bg-gray-800/50 rounded-2xl p-6 border border-gray-700 backdrop-blur-sm w-full">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-semibold text-white">2. Kết quả Phân tích & Tạo ảnh</h2>
                {rawMarkdown && !isLoading && (
                    <button
                        onClick={handleCopy}
                        className="flex items-center space-x-2 bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium py-2 px-3 rounded-lg transition-colors text-sm"
                    >
                        <ClipboardIcon />
                        <span>{copied ? 'Đã sao chép!' : 'Sao chép Markdown'}</span>
                    </button>
                )}
            </div>
            <div className="bg-gray-900/50 rounded-lg p-4 min-h-[400px] border border-gray-700">
                {renderResultTable() ?? (
                  <div className="flex items-center justify-center h-full min-h-[400px]">
                      <p className="text-gray-500 text-center">Kết quả phân tích sẽ hiển thị ở đây.</p>
                  </div>
                )}
            </div>
             {generationError && <p className="text-red-400 text-sm text-center mt-4">{generationError}</p>}
        </div>
      )}
    </div>
  );
}

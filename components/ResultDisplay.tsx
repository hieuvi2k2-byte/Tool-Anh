import React, { useState } from 'react';
import { AnalysisResult } from '../types';
import { ClipboardIcon } from './icons/ClipboardIcon';

interface ResultDisplayProps {
  result: AnalysisResult | null;
  rawMarkdown: string;
  isLoading: boolean;
  error: string | null;
}

export const ResultDisplay: React.FC<ResultDisplayProps> = ({ result, rawMarkdown, isLoading, error }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(rawMarkdown);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const isMultilineColumn = (header: string) => {
      // Columns that are expected to have multi-line content.
      const multilineHeaders = ['Nhân vật', 'Bối cảnh & Kỹ thuật'];
      return multilineHeaders.some(h => header.includes(h));
    };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
          <div className="w-12 h-12 border-4 border-t-transparent border-indigo-500 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-400">AI đang phân tích, vui lòng chờ trong giây lát...</p>
        </div>
      );
    }
    
    if (!result && !error) {
        return (
            <div className="flex items-center justify-center h-full min-h-[400px]">
                <p className="text-gray-500 text-center">Kết quả phân tích sẽ hiển thị ở đây.</p>
            </div>
        );
    }

    if (result && result.rows.length > 0) {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-300 table-auto">
            <thead className="text-xs text-indigo-300 uppercase bg-gray-700/50">
              <tr>
                {result.headers.map((header, index) => (
                  <th key={index} scope="col" className="px-4 py-3 whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b border-gray-700 hover:bg-gray-700/40">
                  {row.map((cell, cellIndex) => {
                    const header = result.headers[cellIndex] || '';
                    
                    return (
                      <td key={cellIndex} className={`px-4 py-3 align-top ${isMultilineColumn(header) ? 'whitespace-pre-wrap' : ''}`}>
                        {cell}
                      </td>
                    )
                  })}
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
    <div className="relative">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-semibold text-white">Kết quả Phân tích</h2>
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
        {renderContent()}
      </div>
    </div>
  );
};
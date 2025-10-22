import React, { useState, useCallback, ChangeEvent, useEffect } from 'react';
import { UploadIcon } from './icons/UploadIcon';

interface ImageUploaderProps {
  onFilesSelected: (files: File[]) => void;
  files: File[];
  id: string;
  fileTypeDescription: string;
  notes?: string;
  size?: 'normal' | 'small';
  multiple?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onFilesSelected, files, id, fileTypeDescription, notes, size = 'normal', multiple = true }) => {
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    // This effect synchronizes the previews with the `files` prop from the parent component.
    const newPreviews = files.map(file => URL.createObjectURL(file));
    
    // Clean up old object URLs from the previous render to prevent memory leaks.
    previews.forEach(url => URL.revokeObjectURL(url));

    setPreviews(newPreviews);

    // Return a cleanup function that will be called when the component unmounts
    // or before the effect runs again for the next `files` prop change.
    return () => {
      newPreviews.forEach(url => URL.revokeObjectURL(url));
    };
    // We intentionally leave out `previews` from the dependency array.
    // This effect should ONLY run when the parent's `files` state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const handleFileChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (fileList) {
      const filesArray: File[] = Array.from(fileList);
      
      // Sort files numerically based on names like scene_01, scene_02...
      if (multiple) {
        filesArray.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      }

      onFilesSelected(filesArray);
    }
    // Reset the input value to allow the user to select the same file(s) again.
    if (event.target) {
        event.target.value = '';
    }
  }, [onFilesSelected, multiple]);

  const heightClass = size === 'small' ? 'h-32' : 'h-48';
  const previewGridCols = size === 'small' ? 'grid-cols-1' : 'grid-cols-5';
  const previewImageContainer = size === 'small' ? 'aspect-square' : 'aspect-video';


  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className={`relative flex flex-col items-center justify-center w-full ${heightClass} border-2 border-dashed border-gray-600 rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700 transition-colors`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
          <UploadIcon />
          <p className="mb-2 text-sm text-gray-400"><span className="font-semibold">Nhấn để tải lên</span> hoặc kéo thả</p>
          <p className="text-xs text-gray-500 px-2">{fileTypeDescription}</p>
          {notes && <p className="text-xs text-gray-500 mt-1">{notes}</p>}
        </div>
        <input id={id} type="file" multiple={multiple} accept="image/*" className="hidden" onChange={handleFileChange} />
      </label>
      
      {previews.length > 0 && (
        <div className="mt-4">
          <h3 className="font-semibold text-gray-300 mb-2 text-xs">Xem trước:</h3>
          <div className={`grid ${previewGridCols} gap-2`}>
            {previews.map((src, index) => (
              <div key={index} className={previewImageContainer}>
                <img src={src} alt={`Preview ${index + 1}`} className="w-full h-full object-cover rounded-md" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
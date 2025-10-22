import { GoogleGenAI, Modality } from "@google/genai";
import { CostumeColorState } from "../App";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const model = 'gemini-2.5-flash';

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

export const analyzeImages = async (files: File[]): Promise<string> => {
  const numFiles = files.length;
  
  const columns = [
    "1. **Ảnh**: Tên file gốc.",
    `2. **Phân tích Nhân vật**:
    *   **Nhân vật A**:
        *   **Hành động & Vị trí**: Mô tả hành động, tư thế, vị trí tương đối, góc nhìn so với máy quay. Nếu không có, ghi "Không có".
        *   **Biểu cảm**: Mô tả ngắn gọn biểu cảm.
    *   **Nhân vật B**:
        *   **Hành động & Vị trí**: Mô tả hành động, tư thế, vị trí tương đối, góc nhìn so với máy quay. Nếu không có, ghi "Không có".
        *   **Biểu cảm**: Mô tả ngắn gọn biểu cảm.
    *   **Nhân vật C**:
        *   **Hành động & Vị trí**: Mô tả hành động, tư thế, vị trí tương đối, góc nhìn so với máy quay. Nếu không có, ghi "Không có".
        *   **Biểu cảm**: Mô tả ngắn gọn biểu cảm.
    *   **Nhân vật D**:
        *   **Hành động & Vị trí**: Mô tả hành động, tư thế, vị trí tương đối, góc nhìn so với máy quay. Nếu không có, ghi "Không có".
        *   **Biểu cảm**: Mô tả ngắn gọn biểu cảm.
    *   **Kích thước so với bối cảnh**: Mô tả kích thước tương đối của các nhân vật so với môi trường xung quanh (ví dụ: "Nhân vật chiếm phần lớn khung hình", "Nhân vật nhỏ bé so với cảnh quan hùng vĩ").
    *   **YÊU CẦU QUAN TRỌNG**:
        *   **TUYỆT ĐỐI KHÔNG SỬ DỤNG TÊN RIÊNG.**
        *   **TUYỆT ĐỐI KHÔNG MÔ TẢ TRANG PHỤC.**`,
    `3. **Bối cảnh & Kỹ thuật**: Phân tích chi tiết các yếu tố sau, sau đó gộp thành một đoạn văn mạch lạc, súc tích:
*   **Cỡ cảnh & Góc máy**: Xác định rõ cỡ cảnh (ví dụ: Toàn cảnh, trung cảnh, cận cảnh) và góc máy (ví dụ: góc cao, góc thấp, ngang tầm mắt).
*   **Môi trường (Bối cảnh)**: Mô tả cực kỳ chi tiết không gian xung quanh. Liệt kê các vật thể, kiến trúc, phong cảnh nổi bật để làm rõ bối cảnh. Ví dụ: "Trong một thư viện cổ kính với các kệ sách gỗ cao tới trần, bàn đọc sách bằng gỗ sồi và cửa sổ lớn nhìn ra khu vườn."
*   **Ánh sáng**: Phân tích nguồn sáng (tự nhiên, nhân tạo), hướng sáng, và chất lượng ánh sáng (gắt, mềm, ấm, lạnh). Ví dụ: "Ánh sáng tự nhiên dịu nhẹ chiếu vào từ cửa sổ bên trái, tạo ra bóng đổ mềm mại."
*   **Phong cách**: Đánh giá theo phong cách hoạt hình 3D, với các chi tiết được làm mịn, nhân vật được tạo hình có tính biểu cảm cao.`
  ];
  
  const systemPrompt = `
Bạn là một trợ lý phân tích cảnh quay chuyên nghiệp cho đoàn làm phim. Tôi sẽ gửi ${numFiles} ảnh tương ứng ${numFiles} cảnh liên tiếp.

**Nhiệm vụ: Phân tích chi tiết từng cảnh vào bảng Markdown**
Với mỗi ảnh, hãy điền thông tin vào một hàng của bảng Markdown với ${columns.length} cột sau. TUÂN THỦ NGHIÊM NGẶT ĐỊNH DẠNG YÊU CẦU CHO TỪNG Ô.

${columns.join('\n\n')}

**Yêu cầu cho bảng:**
- Viết bằng tiếng Việt, ngắn gọn, chuyên nghiệp.
- Trả về **CHỈ DUY NHẤT** một bảng Markdown hoàn chỉnh có đủ ${numFiles} hàng, không có bất kỳ văn bản nào khác trước hoặc sau bảng.

Bây giờ, hãy phân tích ${numFiles} ảnh sau đây theo đúng thứ tự và yêu cầu trên.
`;

  const imageParts = await Promise.all(files.map(fileToGenerativePart));

  const contents = [
    { parts: [{ text: systemPrompt }, ...imageParts] }
  ];

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
    });
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get analysis from Gemini API.");
  }
};

export const generateImageWithNewCharacters = async (
  refCharFiles: { [key: string]: File },
  sceneContext: string,
  modificationPrompt?: string
): Promise<string> => {
  if (Object.keys(refCharFiles).length === 0 || !sceneContext) {
    throw new Error("Character images and scene context are required.");
  }

  const modelName = 'gemini-2.5-flash-image';

  let systemPrompt = `You are a highly skilled AI image generation assistant. Your task is to create a new image by placing new characters into a pre-described scene.

I will provide you with:
1. One to four images of the new characters, labeled "Đây là ảnh cho Nhân vật A", "Đây là ảnh cho Nhân vật B", etc.
2. A detailed analysis of the original scene, presented as a Markdown table. The table also uses "Nhân vật A", "Nhân vật B", etc. to describe their actions and positions.

**Your instructions:**
- Carefully analyze the character images to understand their appearance, style, and features for each respective character (A, B, etc.).
- Carefully analyze the scene description from the Markdown table, paying close attention to:
    - **Phân tích Nhân vật (Character Analysis):** Use the description for "Nhân vật A" to pose the character from the "Nhân vật A" image, and so on for B, C, and D. If the analysis for a character says "Không có" (None), do not include that character.
    - **Bối cảnh & Kỹ thuật (Context & Technique):** This includes the camera angle, shot size, environment details, lighting, and artistic style.
- Generate a single new image that seamlessly integrates the provided characters into the described scene based on their labels.
- The new characters should replace any original characters. Their actions and positions should be logical within the scene, following the analysis provided.
- **Crucially, you must match the original scene's camera angle, lighting, and overall 3D cartoon art style precisely.**
- Do not include any text, watermarks, or artifacts in the final image.`;

  if (modificationPrompt && modificationPrompt.trim()) {
    systemPrompt += `

**IMPORTANT MODIFICATION REQUEST:** A specific change has been requested for this image generation. Please apply the following instruction: "${modificationPrompt.trim()}"`;
  }

  systemPrompt += `

The output must be only the generated image.`;

  const characterImageParts = [];
  for (const charKey of Object.keys(refCharFiles).sort()) { // Sort keys to maintain order
    characterImageParts.push({ text: `Đây là ảnh cho Nhân vật ${charKey}:` });
    characterImageParts.push(await fileToGenerativePart(refCharFiles[charKey]));
  }
  
  const contents = [{
    parts: [
      { text: systemPrompt },
      ...characterImageParts,
      { text: `\n\nHere is the scene context:\n\n${sceneContext}` }
    ]
  }];
  
  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: contents,
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return part.inlineData.data;
      }
    }
    throw new Error("No image data found in the response.");
  } catch (error) {
    console.error("Error calling Gemini API for image generation:", error);
    throw new Error("Failed to generate new image from Gemini API.");
  }
};

export const suggestNewVeoPrompt = async (sceneContext: string): Promise<string> => {
  const systemPrompt = `
Bạn là một đạo diễn sáng tạo chuyên viết prompt cho mô hình AI tạo video Veo 3.
Dựa vào thông tin chi tiết của một cảnh quay dưới đây, hãy viết MỘT gợi ý prompt Veo 3 MỚI và SÁNG TẠO HƠN so với gợi ý đã có.

**Thông tin cảnh quay:**
${sceneContext}

**Yêu cầu cho prompt mới:**
- Sáng tạo một kịch bản chuyển động khác biệt nhưng vẫn phải hợp lý với bối cảnh, nhân vật và góc quay đã được mô tả.
- Prompt phải ngắn gọn, tối ưu cho Veo 3.
- Trả về KẾT QUẢ DUY NHẤT bằng cả tiếng Việt và tiếng Anh theo định dạng sau, không giải thích hay thêm bất kỳ ghi chú nào khác:
**VN:** [Prompt tiếng Việt mới]
**EN:** [Prompt tiếng Anh mới]
`;

  const contents = [{ parts: [{ text: systemPrompt }] }];

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
    });
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API for suggestion:", error);
    throw new Error("Failed to get new prompt suggestion from Gemini API.");
  }
};

export const generateCharacterPrompts = async (files: File[], transformation: string): Promise<string[]> => {
  const imageParts = await Promise.all(files.map(fileToGenerativePart));

  const transformationInstruction = transformation.trim()
    ? `Biến đổi (các) nhân vật dựa trên yêu cầu này: "${transformation.trim()}". Giữ nguyên nét mặt và các đặc điểm nhận dạng ban đầu trừ khi việc biến đổi yêu cầu thay đổi chúng.`
    : 'Giữ nguyên thiết kế nhân vật ban đầu mà không có bất kỳ sự biến đổi nào.';

  const systemPrompt = `
Bạn là một kỹ sư prompt AI chuyên nghiệp, chuyên tạo ra các mô tả nhân vật chi tiết. Tôi sẽ cung cấp ${files.length} ảnh.

**Nhiệm vụ:**
Với MỖI ảnh, hãy xác định TẤT CẢ nhân vật trong đó. Sau đó, với MỖI nhân vật, hãy tạo MỘT prompt mô tả cực kỳ chi tiết bằng TIẾNG VIỆT để tái tạo lại họ một cách chính xác.

**Yêu cầu cho mỗi prompt:**
1.  **Ngôn ngữ:** Toàn bộ prompt phải bằng TIẾNG VIỆT.
2.  **Cấu trúc cốt lõi:** Bắt đầu bằng "Chân dung toàn thân của một nhân vật".
3.  **Tư thế (BẮT BUỘC):** Nhân vật PHẢI đứng thẳng, nhìn về phía trước, hai tay duỗi thẳng hai bên. Đây là yêu cầu nghiêm ngặt về tư thế.
4.  **Phông nền:** Chỉ định một "phông nền trơn đơn giản, màu đồng nhất".
5.  **Mô tả nhân vật:** Đây là phần quan trọng nhất. Từ hình ảnh, hãy suy luận và mô tả các thuộc tính sau đây một cách cực kỳ chi tiết:
    *   **Nhận dạng và vóc dáng:** Cung cấp mô tả cực kỳ chi tiết và cụ thể.
        *   **Giới tính:** nam, nữ, hoặc khác.
        *   **Tuổi:** Suy ra một độ tuổi cụ thể (ví dụ: "khoảng 32 tuổi", "một đứa trẻ 7 tuổi"). Không sử dụng khoảng tuổi như "độ tuổi 20".
        *   **Chiều cao & Cân nặng:** Cung cấp một ước tính cụ thể, thực tế bằng đơn vị mét (ví dụ: "cao khoảng 175cm", "nặng khoảng 68kg"). Đây là một chi tiết quan trọng.
        *   **Hình dáng cơ thể:** Mô tả hình dáng cơ thể với chi tiết phong phú (ví dụ: "thân hình lực lưỡng và săn chắc với vai rộng", "thân hình quả lê với những đường cong mềm mại", "khung người gầy và khẳng khiu").
    *   **Khuôn mặt và Biểu cảm:** Biểu cảm khuôn mặt chi tiết (ví dụ: nụ cười vui vẻ, cái cau mày trầm tư), màu mắt, màu tóc, kiểu tóc và kết cấu.
    *   **Da/Lông:** Tông màu da đối với người. Nếu nhân vật là động vật hoặc sinh vật, hãy mô tả chi tiết bộ lông, vảy hoặc lông vũ của nó, bao gồm màu sắc, hoa văn và kết cấu.
    *   **Trang phục và Giày dép:** Mô tả toàn bộ trang phục của nhân vật từ đầu đến chân. Chi tiết từng món đồ (kiểu dáng, màu sắc, chất liệu) và giày dép.
6.  **Biến đổi nhân vật:** ${transformationInstruction}
7.  **Phong cách nghệ thuật:** Kết thúc prompt bằng "Hoạt hình 3D phong cách Pixar Disney, siêu chi tiết, điện ảnh".
8.  **Định dạng đầu ra:**
    *   Tách prompt cho mỗi nhân vật bằng \`---\` trên một dòng mới.
    *   Chỉ trả về các prompt và các dấu phân cách. KHÔNG bao gồm bất kỳ tiêu đề, đầu mục hoặc văn bản nào khác.

**Ví dụ cho một ảnh có hai nhân vật:**
Chân dung toàn thân của một nhân vật đang đứng thẳng, tay duỗi thẳng hai bên. Một người đàn ông, 32 tuổi, cao khoảng 185cm và nặng 80kg, thân hình lực lưỡng. Anh ấy có nụ cười tự tin, đôi mắt xanh sắc sảo và mái tóc nâu ngắn, rối. Anh ấy đang mặc một chiếc áo khoác da màu đen bên ngoài áo phông trắng, quần jean xanh đậm và đôi bốt chiến đấu màu nâu. phông nền trơn đơn giản, màu đồng nhất. Hoạt hình 3D phong cách Pixar Disney, siêu chi tiết, điện ảnh
---
Chân dung toàn thân của một nhân vật đang đứng thẳng, tay duỗi thẳng hai bên. Một bé gái, 8 tuổi, cao khoảng 125cm và nặng 25kg, vóc dáng nhỏ nhắn. Cô bé có nụ cười vui vẻ, đôi mắt xanh lục to tròn và mái tóc đỏ rực được tết bím hai bên. Cô bé đang mặc một chiếc váy mùa hè màu vàng có họa tiết hoa cúc và đi giày thể thao màu trắng. phông nền trơn đơn giản, màu đồng nhất. Hoạt hình 3D phong cách Pixar Disney, siêu chi tiết, điện ảnh

Bây giờ, hãy tạo các prompt cho ${files.length} ảnh sau đây.
`;

  const contents = [{ parts: [{ text: systemPrompt }, ...imageParts] }];

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
    });

    const rawResult = response.text.trim();
    // Split the result by '---' and filter out any empty strings that might result from splitting
    const prompts = rawResult.split('---').map(p => p.trim()).filter(Boolean);

    return prompts;
  } catch (error) {
    console.error("Error calling Gemini API for character prompts:", error);
    throw new Error("Failed to generate character prompts from Gemini API.");
  }
};

export const generateCharacterImageFromPrompt = async (prompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: '9:16',
        },
    });
    
    if (response.generatedImages && response.generatedImages.length > 0) {
      const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
      return base64ImageBytes;
    } else {
        throw new Error("No image data found in the response from Imagen.");
    }

  } catch (error) {
    console.error("Error calling Imagen API for character generation:", error);
    throw new Error("Failed to generate character image from Imagen API.");
  }
};

export const rewritePromptWithCostumeChange = async (originalPrompt: string, costumeChange: string): Promise<string> => {
  const systemPrompt = `
Bạn là một kỹ sư prompt AI chuyên nghiệp. Nhiệm vụ của bạn là viết lại một prompt mô tả nhân vật để kết hợp một yêu cầu thay đổi trang phục cụ thể.

**Hướng dẫn:**
1.  Tôi sẽ cung cấp cho bạn một "Prompt gốc" và một "Yêu cầu thay đổi trang phục".
2.  Mục tiêu của bạn là tích hợp một cách liền mạch yêu cầu thay đổi trang phục vào prompt.
3.  Bạn PHẢI giữ lại hoàn hảo mọi chi tiết khác từ prompt gốc, bao gồm:
    *   Tư thế (ví dụ: "đứng thẳng, hai tay duỗi thẳng hai bên")
    *   Vóc dáng, giới tính, tuổi
    *   Khuôn mặt và biểu cảm, màu mắt, chi tiết tóc
    *   Phong cách nghệ thuật (ví dụ: "Hoạt hình 3D phong cách Pixar Disney, siêu chi tiết, điện ảnh")
    *   Phông nền (ví dụ: "phông nền trơn đơn giản, màu đồng nhất")
4.  Prompt mới phải là một đoạn văn mạch lạc duy nhất. Đừng chỉ nối thêm thay đổi. Hãy thay thế mô tả trang phục ban đầu bằng mô tả mới.
5.  Đầu ra chỉ được là prompt đã được viết lại, bằng TIẾNG VIỆT. Không thêm bất kỳ văn bản, tiêu đề hoặc giải thích nào khác.

**Prompt gốc:**
${originalPrompt}

**Yêu cầu thay đổi trang phục:**
${costumeChange}

Bây giờ, hãy cung cấp prompt đã được viết lại.
`;

  const contents = [{ parts: [{ text: systemPrompt }] }];

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error calling Gemini API for prompt rewrite:", error);
    throw new Error("Failed to rewrite prompt from Gemini API.");
  }
};
import React, { useState } from 'react';
import { Camera, CameraResultType } from '@capacitor/camera';
import Tesseract from 'tesseract.js';

const OCRCapture: React.FC = () => {
  const [photo, setPhoto] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState<string>('');

  const tomarFoto = async () => {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
      });
      setPhoto(image.dataUrl || null);
      if (image.dataUrl) {
        procesarOCR(image.dataUrl);
      }
    } catch (error) {
      alert('No se pudo acceder a la cámara.');
    }
  };

  const procesarOCR = async (imageDataUrl: string) => {
    setOcrText('Procesando...');
    const result = await Tesseract.recognize(imageDataUrl, 'spa');
    setOcrText(result.data.text);
    // Aquí puedes agregar lógica para extraer nombre, apellidos y número de cédula
  };

  return (
    <div>
      <button onClick={tomarFoto}>Capturar Cédula</button>
      {photo && (
        <div>
          <img src={photo} alt="Cédula capturada" style={{ width: '100%', maxWidth: 300 }} />
          <pre style={{ whiteSpace: 'pre-wrap', marginTop: 16 }}>{ocrText}</pre>
        </div>
      )}
    </div>
  );
};

export default OCRCapture;
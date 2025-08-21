// components/hooks/useCamera.ts
import { useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

export const useCamera = () => {
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const takePhoto = async (): Promise<string | null> => {
    try {
      setIsTakingPhoto(true);
      setError(null);

      console.log('Solicitando permisos de cámara...');
      
      const permissions = await Camera.checkPermissions();
      console.log('Permisos actuales:', permissions);
      
      if (permissions.camera !== 'granted') {
        console.log('Solicitando permisos...');
        const newPermissions = await Camera.requestPermissions();
        console.log('Nuevos permisos:', newPermissions);
        
        if (newPermissions.camera !== 'granted') {
          setError('Permisos de cámara denegados. Por favor, permite el acceso a la cámara en configuración.');
          return null;
        }
      }

      console.log('Abriendo cámara...');
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera,
        promptLabelHeader: 'Tomar foto de cédula',
        promptLabelPhoto: 'Desde galería',
        promptLabelPicture: 'Tomar foto',
        correctOrientation: true
      });

      console.log('Foto tomada exitosamente:', image.webPath);
      return image.webPath || null;

    } catch (err: any) {
      console.error('Error en useCamera:', err);
      setError(`Error al acceder a la cámara: ${err.message}`);
      return null;
    } finally {
      setIsTakingPhoto(false);
    }
  };

  const clearError = () => setError(null);

  return {
    takePhoto,
    isTakingPhoto,
    error,
    clearError
  };
};
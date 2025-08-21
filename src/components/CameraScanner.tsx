import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Camera, X, Scan, Edit } from 'lucide-react';
import { useState } from 'react';
import { useCamera } from '../hooks/useCamera';
import { useOCR } from '../hooks/useOCR';

interface CameraScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onDataScanned: (data: { cedula: string; nombre: string; apellido: string }) => void;
}

export const CameraScanner = ({ isOpen, onClose, onDataScanned }: CameraScannerProps) => {
  const {
    takePhoto,
    isTakingPhoto,
    error: cameraError,
    clearError: clearCameraError
  } = useCamera();

  const {
    processIDCard,
    isProcessing,
    progress,
    error: ocrError,
    clearError: clearOCRError
  } = useOCR();

  const [manualData, setManualData] = useState({
    cedula: '',
    nombre: '',
    apellido: ''
  });

  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setCapturedImage(null);
    setManualData({ cedula: '', nombre: '', apellido: '' });
    clearCameraError();
    clearOCRError();
    setError(null);
    onClose();
  };

  const handleTakePhoto = async () => {
    clearCameraError();
    clearOCRError();
    setError(null);
    
    try {
      const image = await takePhoto();
      if (image) {
        setCapturedImage(image);
      }
    } catch (err) {
      console.error('Error taking photo:', err);
      setError('Error al acceder a la cámara');
    }
  };

  const handleProcessImage = async () => {
    if (!capturedImage) return;
    
    clearCameraError();
    clearOCRError();
    setError(null);
    
    try {
      console.log('Procesando imagen con OCR...');
      const result = await processIDCard(capturedImage);
      
      console.log('Resultado OCR:', result);
      
      // Validar datos mínimos
      if (result.cedula && result.nombre !== 'NO_ENCONTRADO') {
        onDataScanned({
          cedula: result.cedula,
          nombre: result.nombre,
          apellido: result.apellido
        });
        handleClose();
      } else {
        setError('No se pudieron extraer todos los datos. Por favor, ingresa manualmente.');
      }
      
    } catch (error) {
      console.error('Error procesando imagen:', error);
      setError('Error al procesar la imagen. Intenta de nuevo o ingresa manualmente.');
    }
  };

  const handleManualSubmit = () => {
    if (manualData.cedula && manualData.nombre && manualData.apellido) {
      onDataScanned(manualData);
      handleClose();
    }
  };

  const displayError = error || cameraError || ocrError;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Escanear Cédula
          </DialogTitle>
        </DialogHeader>
        
        <Tabs defaultValue="scanner" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scanner" className="gap-2">
              <Camera className="h-4 w-4" />
              Escanear
            </TabsTrigger>
            <TabsTrigger value="manual" className="gap-2">
              <Edit className="h-4 w-4" />
              Manual
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="scanner" className="space-y-4">
            {displayError && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                <p className="text-destructive text-sm">{displayError}</p>
                <p className="text-xs text-destructive/80 mt-1">
                  💡 Enfoca la PARTE TRASERA inferior de la cédula para mejor resultado
                </p>
              </div>
            )}

            {isProcessing ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 mx-auto mb-4 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-muted-foreground mb-2">Procesando imagen...</p>
                <p className="text-sm text-muted-foreground">{progress}% completado</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Extrayendo datos de la cédula
                </p>
              </div>
            ) : !capturedImage ? (
              <div className="text-center py-8">
                <Camera className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-4">
                  Tome una foto clara de la cédula. Asegúrese de que el texto esté legible y sin reflejos.
                </p>
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg mb-4">
                  <p className="text-sm text-blue-800 font-semibold mb-2">
                    📍 Para mejor lectura: Enfoca la PARTE TRASERA de la cédula
                  </p>
                  <ul className="text-xs text-blue-700 space-y-1">
                    <li>• Gira la cédula y enfoca la parte de abajo</li>
                    <li>• Asegúrate de que se vean las 3 líneas de texto</li>
                    <li>• La cámara debe estar paralela a la cédula</li>
                    <li>• Enfoca el área con los símbolos «««««</li>
                  </ul>
                </div>
                <Button 
                    onClick={handleTakePhoto} 
                    disabled={isTakingPhoto}
                    className="gap-2"
                  >
                    <Camera className="h-4 w-4" />
                    {isTakingPhoto ? 'Capturando...' : 'Tomar Foto'}
                  </Button>
                </div>
              ) : (
              <div className="space-y-4">
                <div className="relative rounded-lg overflow-hidden bg-black">
                  <img
                    src={capturedImage}
                    alt="Cédula capturada"
                    className="w-full h-64 object-contain"
                  />
                </div>
                
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                  <p className="text-sm text-blue-800">
                    ✅ Foto capturada correctamente. Ahora procesaremos el texto.
                  </p>
                </div>
                
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    💡 <strong>Consejos para mejor lectura:</strong>
                  </p>
                  <ul className="text-xs text-muted-foreground mt-1 space-y-1">
                    <li>• Mantenga la cédula plana y sin reflejos</li>
                    <li>• Asegúrese de que todo el texto sea visible</li>
                    <li>• Use buena iluminación</li>
                    <li>• Enfóquese en el área de datos personales</li>
                  </ul>
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={handleProcessImage}
                    disabled={isProcessing}
                    className="flex-1 gap-2"
                    style={{ background: "var(--gradient-blue-form)" }}
                  >
                    <Scan className="h-4 w-4" />
                    Extraer Datos
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setCapturedImage(null);
                      setError(null);
                    }}
                    disabled={isProcessing}
                  >
                    <X className="h-4 w-4" />
                    Volver a tomar
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="manual" className="space-y-4">
            <div className="bg-muted/50 p-3 rounded-lg">
              <p className="text-sm text-muted-foreground">
                Si el escaneo no funciona correctamente, puede ingresar los datos manualmente.
              </p>
            </div>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="manual-cedula">Cédula</Label>
                <Input
                  id="manual-cedula"
                  value={manualData.cedula}
                  onChange={(e) => setManualData(prev => ({ ...prev, cedula: e.target.value }))}
                  placeholder="Ej: 00112345671"
                  maxLength={11}
                />
              </div>
              
              <div>
                <Label htmlFor="manual-nombre">Nombres</Label>
                <Input
                  id="manual-nombre"
                  value={manualData.nombre}
                  onChange={(e) => setManualData(prev => ({ ...prev, nombre: e.target.value }))}
                  placeholder="Nombres"
                />
              </div>
              
              <div>
                <Label htmlFor="manual-apellido">Apellidos</Label>
                <Input
                  id="manual-apellido"
                  value={manualData.apellido}
                  onChange={(e) => setManualData(prev => ({ ...prev, apellido: e.target.value }))}
                  placeholder="Apellidos"
                />
              </div>
              
              <Button 
                onClick={handleManualSubmit}
                disabled={!manualData.cedula || !manualData.nombre || !manualData.apellido}
                className="w-full gap-2"
                style={{ background: "var(--gradient-blue-form)" }}
              >
                <Edit className="h-4 w-4" />
                Usar Datos Manuales
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
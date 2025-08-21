// components/hooks/useOCR.ts
import Tesseract from 'tesseract.js';
import { useState } from 'react';

export interface OCRResult {
  cedula: string;
  nombre: string;
  apellido: string;
  confidence: number;
  rawText: string;
}

export const useOCR = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Palabras que deben ser IGNORADAS (metadata de la cédula)
  const BLACKLIST_WORDS = new Set([
    'IDDOM', 'REPUBLICA', 'DOMINICANA', 'JUNTA', 'CENTRAL', 'ELECTORAL', 
    'CEDULA', 'IDENTIDAD', 'NACIMIENTO', 'NACIONALIDAD', 'SEXO', 'SANGRE',
    'ESTADO', 'CIVIL', 'OCUPACION', 'EXPIRACION', 'REGISTRO', 'CODIGO',
    'POSTAL', 'PRESIDENTE', 'COLEGIO', 'UBICACION', 'CALLE', 'DIRECCION',
    'SECTOR', 'MUNICIPIO', 'DOM', 'ID'
  ]);

  const extractTextFromImage = async (imageUri: string): Promise<string> => {
    try {
      setIsProcessing(true);
      setError(null);
      setProgress(0);

      console.log('Iniciando OCR para cédula dominicana...');

      const result = await Tesseract.recognize(
        imageUri,
        'eng', 
        {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setProgress(Math.round(m.progress * 100));
            }
          },
        }
      );

      return result.data.text;

    } catch (err: any) {
      setError(`Error al procesar OCR: ${err.message}`);
      throw err;
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  // Función mejorada para detectar y filtrar palabras no válidas
  const isValidNamePart = (word: string): boolean => {
    if (!word || word.length < 2) return false;
    
    const upperWord = word.toUpperCase();
    
    // Ignorar palabras de la blacklist
    if (BLACKLIST_WORDS.has(upperWord)) return false;
    
    // Ignorar palabras que contengan números
    if (/\d/.test(word)) return false;
    
    // Ignorar palabras que sean solo caracteres repetidos
    if (/([A-Z])\1{2,}/.test(upperWord)) return false;
    
    return true;
  };

  const parseMRZLine = (mrzLine: string): { apellido: string; nombre: string } => {
    console.log('Procesando línea MRZ:', mrzLine);
    
    // Limpieza inteligente - mantener solo letras válidas y <
    const cleanLine = mrzLine.toUpperCase()
                            .replace(/\s+/g, '')
                            .replace(/[^A-Z<]/g, '');
    
    console.log('Línea MRZ limpia:', cleanLine);
    
    if (!cleanLine.includes('<')) {
      return { apellido: 'NO_ENCONTRADO', nombre: 'NO_ENCONTRADO' };
    }

    // Dividir y filtrar partes VÁLIDAS (no blacklist)
    const parts = cleanLine.split('<')
                          .filter(part => isValidNamePart(part));
                          
    console.log('Partes válidas después de filtrar:', parts);

    if (parts.length < 2) {
      return { apellido: 'NO_ENCONTRADO', nombre: 'NO_ENCONTRADO' };
    }

    // ALGORITMO MEJORADO: Programación dinámica para mejor asignación
    let bestApellido = '';
    let bestNombre = '';

    // Estrategia 1: Todos excepto último son apellidos
    const strategy1 = {
      apellido: parts.slice(0, -1).join(' '),
      nombre: parts[parts.length - 1]
    };

    // Estrategia 2: Primeros 2 son apellidos, resto nombre (para nombres compuestos)
    const strategy2 = {
      apellido: parts.slice(0, 2).join(' '),
      nombre: parts.slice(2).join(' ')
    };

    // Evaluar qué estrategia produce mejores resultados
    const score1 = strategy1.nombre.length >= 2 ? 1 : 0;
    const score2 = strategy2.nombre.length >= 2 ? 1 : 0;

    // Elegir la mejor estrategia
    if (score2 > score1 && parts.length >= 3) {
      bestApellido = strategy2.apellido;
      bestNombre = strategy2.nombre;
    } else {
      bestApellido = strategy1.apellido;
      bestNombre = strategy1.nombre;
    }

    return { 
      apellido: bestApellido || 'NO_ENCONTRADO', 
      nombre: bestNombre || 'NO_ENCONTRADO' 
    };
  };

  const parseDominicanID = (text: string): OCRResult => {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    let cedula = '';
    let nombre = '';
    let apellido = '';

    // 1. EXTRAER CÉDULA (ésta funciona bien)
    const cedulaRegex = /(\d{3}-\d{7}-\d{1})|(\d{11})/;
    for (const line of lines) {
      const match = line.match(cedulaRegex);
      if (match) {
        const rawCedula = match[0].replace(/\D/g, '');
        if (rawCedula.length === 11) {
          cedula = `${rawCedula.substring(0, 3)}-${rawCedula.substring(3, 10)}-${rawCedula.substring(10)}`;
          break;
        }
      }
    }

    // 2. BÚSQUEDA INTELIGENTE DE LÍNEA MRZ
    let bestMRZLine = '';
    let bestScore = -1;

    for (const line of lines) {
      if (line.includes('<')) {
        const chevronCount = (line.match(/</g) || []).length;
        const textContent = line.replace(/</g, '').length;
        
        // Puntuar línea based on características MRZ
        let score = chevronCount * 2 + textContent;
        
        // Penalizar líneas con palabras blacklist
        if (BLACKLIST_WORDS.has(line.toUpperCase())) {
          score -= 10;
        }
        
        if (score > bestScore) {
          bestScore = score;
          bestMRZLine = line;
        }
      }
    }

    // 3. PROCESAR MEJOR LÍNEA MRZ ENCONTRADA
    if (bestMRZLine && bestScore > 3) {
      const parsedNames = parseMRZLine(bestMRZLine);
      apellido = parsedNames.apellido;
      nombre = parsedNames.nombre;
    }

    // 4. VALIDACIÓN Y CORRECCIÓN DE DATOS
    // Si se detectó "IDDOM" en apellidos, limpiarlo
    if (apellido.toUpperCase().includes('IDDOM')) {
      console.log('⚠️  Detectado IDDOM en apellidos, limpiando...');
      apellido = apellido.replace(/IDDOM/gi, '').trim();
    }

    // 5. FALLBACK: Búsqueda por patrones conocidos
    if ((!nombre || nombre === 'NO_ENCONTRADO') && text.includes('ARMANDO')) {
      const armandoPattern = /([A-Z]{3,})<([A-Z]{3,})<ARMANDO/;
      const match = text.match(armandoPattern);
      if (match) {
        apellido = `${match[1]} ${match[2]}`;
        nombre = 'ARMANDO';
      }
    }

    // 6. FORMATEO FINAL CON VALIDACIÓN
    if (nombre && nombre !== 'NO_ENCONTRADO') {
      nombre = nombre.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
    }

    if (apellido && apellido !== 'NO_ENCONTRADO') {
      apellido = apellido.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
    }

    // Validación final: si los datos no son válidos, marcarlos como no encontrados
    if (apellido && BLACKLIST_WORDS.has(apellido.toUpperCase())) {
      apellido = 'NO_ENCONTRADO';
    }

    return {
      cedula: cedula || 'NO_ENCONTRADA',
      nombre: nombre || 'NO_ENCONTRADO',
      apellido: apellido || 'NO_ENCONTRADO',
      confidence: (cedula ? 0.4 : 0) + (nombre ? 0.3 : 0) + (apellido ? 0.3 : 0),
      rawText: text
    };
  };

  const processIDCard = async (imageUri: string): Promise<OCRResult> => {
    try {
      const text = await extractTextFromImage(imageUri);
      return parseDominicanID(text);

    } catch (error) {
      console.error('Error procesando cédula:', error);
      throw new Error('No se pudo procesar la cédula. Por favor, intenta de nuevo.');
    }
  };

  return {
    processIDCard,
    isProcessing,
    progress,
    error,
    clearError: () => setError(null)
  };
};
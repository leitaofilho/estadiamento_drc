'use client'

import { useState, useEffect, useRef } from 'react'
import {
  VStack,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  Input,
  Select,
  Checkbox,
  Button,
  Box,
  Heading,
  Text,
  FormErrorMessage,
  useToast,
  Progress
} from '@chakra-ui/react'
import { predict } from '../utils/modelInference'
import modelParameters from '../utils/modelParameters'
import { debugLog, getDebugLogs } from '../utils/debug';
import { analyzePatientData, CLASS_NAMES, type FormData, type ResultData } from '../utils/clinicalValidation';

interface ValidationRange {
  min: number;
  max: number;
  label: string;
}

const initialFormData: FormData = {
  idade: '',
  sexo: 'M',
  cor: '0',
  cor2: '0',
  imc: '',
  cc: '',
  rcq: '',
  pas: '',
  pad: '',
  fuma: false,
  realizaExercicio: false,
  bebe: false,
  dm: false,
  has: false
};

const VALIDATION_RANGES: Record<string, ValidationRange> = {
  idade: { min: 18, max: 120, label: 'Idade' },
  imc: { min: 10, max: 60, label: 'IMC' },
  cc: { min: 40, max: 200, label: 'Circunferência da cintura' },
  rcq: { min: 0.5, max: 2, label: 'RCQ' },
  pas: { min: 70, max: 250, label: 'PAS' },
  pad: { min: 40, max: 150, label: 'PAD' }
};

export default function DRCForm() {
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [resultado, setResultado] = useState<ResultData | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const resultadoRef = useRef<HTMLDivElement | null>(null);
  const toast = useToast();

  useEffect(() => {
    const loadModel = async () => {
      try {
        debugLog('DRCForm', 'Iniciando carregamento do modelo');
        setLoadingProgress(10);

        await modelParameters.loadParameters();
        setLoadingProgress(50);

        const arch = modelParameters.getModelArchitecture();
        if (!arch) {
          throw new Error('Arquitetura do modelo não carregada');
        }

        debugLog('DRCForm', 'Arquitetura carregada');
        setIsModelLoaded(true);
        setLoadingProgress(100);

      } catch (error: any) {
        debugLog('DRCForm', 'Erro no carregamento', {
          error: error.message,
          stack: error.stack
        });

        toast({
          title: 'Erro ao carregar o modelo',
          description: (
            <Box>
              <Text>Erro: {error.message}</Text>
              <Button
                size="sm"
                mt={2}
                onClick={() => {
                  console.log('Debug Logs:', getDebugLogs());
                  toast({
                    title: 'Logs copiados',
                    description: 'Os logs foram impressos no console',
                    status: 'info'
                  });
                }}
              >
                Ver Logs de Debug
              </Button>
            </Box>
          ),
          status: 'error',
          duration: null,
          isClosable: true
        });
      }
    };

    loadModel();
  }, [toast]);

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};

    Object.entries(VALIDATION_RANGES).forEach(([field, range]) => {
      const value = parseFloat(formData[field as keyof FormData] as string);
      if (!formData[field as keyof FormData]) {
        newErrors[field as keyof FormData] = `${range.label} é obrigatório(a)`;
      } else if (isNaN(value) || value < range.min || value > range.max) {
        newErrors[field as keyof FormData] = `${range.label} deve estar entre ${range.min} e ${range.max}`;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    if (name === 'cor') {
      const cor2Value = value === '0' ? '0' : '1';
      setFormData(prev => ({
        ...prev,
        [name]: value,
        cor2: cor2Value
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
      }));
    }

    if (errors[name as keyof FormData]) {
      setErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm() || !isModelLoaded || isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      debugLog('DRCForm', 'Iniciando predição', { formData });

      const modelResult = await predict({
        idade: parseFloat(formData.idade),
        imc: parseFloat(formData.imc),
        cc: parseFloat(formData.cc),
        rcq: parseFloat(formData.rcq),
        pas: parseFloat(formData.pas),
        pad: parseFloat(formData.pad),
        cor: parseInt(formData.cor),
        cor2: parseInt(formData.cor2),
        fuma: formData.fuma,
        realizaExercicio: formData.realizaExercicio,
        bebe: formData.bebe,
        dm: formData.dm,
        has: formData.has
      });

      const finalResult = analyzePatientData(formData, modelResult.probabilities);
      setResultado(finalResult);

      // Adicione este bloco para realizar a rolagem suave
      setTimeout(() => {
        if (resultadoRef.current) {
          if ("scrollIntoView" in resultadoRef.current) {
            resultadoRef.current.scrollIntoView({
              behavior: 'smooth',
              block: 'start'
            } as ScrollIntoViewOptions);
          }
        }
      }, 100);

    } catch (error: any) {
      debugLog('DRCForm', 'Erro na predição', {
        error: error.message,
        stack: error.stack
      });

      toast({
        title: 'Erro na classificação',
        description: `Erro: ${error.message}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <VStack spacing={6} w="full" maxW="container.md" mx="auto" p={4}>
      {!isModelLoaded && (
        <Box w="full">
          <Text mb={2} textAlign="center">Carregando modelo...</Text>
          <Progress value={loadingProgress} size="xs" colorScheme="blue" />
        </Box>
      )}

      <form onSubmit={handleSubmit} style={{ width: '100%' }}>
        <VStack spacing={8} align="stretch">
          {/* Dados Demográficos */}
          <Box>
            <Heading as="h2" size="md" mb={4}>
              Dados Demográficos
            </Heading>
            <Grid templateColumns="repeat(3, 1fr)" gap={6}>
              <GridItem>
                <FormControl isInvalid={!!errors.idade}>
                  <FormLabel>Idade</FormLabel>
                  <Input
                    name="idade"
                    type="number"
                    value={formData.idade}
                    onChange={handleInputChange}
                    placeholder="Ex: 45"
                  />
                  {errors.idade && (
                    <FormErrorMessage>{errors.idade}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel>Sexo</FormLabel>
                  <Select
                    name="sexo"
                    value={formData.sexo}
                    onChange={handleInputChange}
                  >
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </Select>
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel>Cor/Etnia</FormLabel>
                  <Select
                    name="cor"
                    value={formData.cor}
                    onChange={handleInputChange}
                  >
                    <option value="0">Branca</option>
                    <option value="1">Parda</option>
                    <option value="2">Negra</option>
                    <option value="3">Outros</option>
                  </Select>
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Medidas Antropométricas */}
          <Box>
            <Heading as="h2" size="md" mb={4}>
              Medidas Antropométricas
            </Heading>
            <Grid templateColumns="repeat(2, 1fr)" gap={6}>
              <GridItem>
                <FormControl isInvalid={!!errors.imc}>
                  <FormLabel>IMC (kg/m²)</FormLabel>
                  <Input
                    name="imc"
                    type="number"
                    step="0.1"
                    value={formData.imc}
                    onChange={handleInputChange}
                    placeholder="Ex: 24.5"
                  />
                  {errors.imc && (
                    <FormErrorMessage>{errors.imc}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl isInvalid={!!errors.cc}>
                  <FormLabel>Circunferência da Cintura (cm)</FormLabel>
                  <Input
                    name="cc"
                    type="number"
                    step="0.1"
                    value={formData.cc}
                    onChange={handleInputChange}
                    placeholder="Ex: 85"
                  />
                  {errors.cc && (
                    <FormErrorMessage>{errors.cc}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl isInvalid={!!errors.rcq}>
                  <FormLabel>Relação Cintura-Quadril</FormLabel>
                  <Input
                    name="rcq"
                    type="number"
                    step="0.01"
                    value={formData.rcq}
                    onChange={handleInputChange}
                    placeholder="Ex: 0.85"
                  />
                  {errors.rcq && (
                    <FormErrorMessage>{errors.rcq}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Pressão Arterial */}
          <Box>
            <Heading as="h2" size="md" mb={4}>
              Pressão Arterial
            </Heading>
            <Grid templateColumns="repeat(2, 1fr)" gap={6}>
              <GridItem>
                <FormControl isInvalid={!!errors.pas}>
                  <FormLabel>Pressão Arterial Sistólica (mmHg)</FormLabel>
                  <Input
                    name="pas"
                    type="number"
                    value={formData.pas}
                    onChange={handleInputChange}
                    placeholder="Ex: 120"
                  />
                  {errors.pas && (
                    <FormErrorMessage>{errors.pas}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl isInvalid={!!errors.pad}>
                  <FormLabel>Pressão Arterial Diastólica (mmHg)</FormLabel>
                  <Input
                    name="pad"
                    type="number"
                    value={formData.pad}
                    onChange={handleInputChange}
                    placeholder="Ex: 80"
                  />
                  {errors.pad && (
                    <FormErrorMessage>{errors.pad}</FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Hábitos de Vida */}
          <Box>
            <Heading as="h2" size="md" mb={4}>
              Hábitos de Vida
            </Heading>
            <Grid templateColumns="repeat(3, 1fr)" gap={6}>
              <GridItem>
                <FormControl>
                  <FormLabel>Tabagismo</FormLabel>
                  <Checkbox
                    name="fuma"
                    isChecked={formData.fuma}
                    onChange={handleInputChange}
                  >
                    Fumante
                  </Checkbox>
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel>Atividade Física</FormLabel>
                  <Checkbox
                    name="realizaExercicio"
                    isChecked={formData.realizaExercicio}
                    onChange={handleInputChange}
                  >
                    Realiza exercícios
                  </Checkbox>
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel>Etilismo</FormLabel>
                  <Checkbox
                    name="bebe"
                    isChecked={formData.bebe}
                    onChange={handleInputChange}
                  >
                    Consome bebidas alcoólicas
                  </Checkbox>
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Condições Médicas */}
          <Box>
            <Heading as="h2" size="md" mb={4}>
              Condições Médicas
            </Heading>
            <Grid templateColumns="repeat(2, 1fr)" gap={6}>
              <GridItem>
                <FormControl>
                  <FormLabel>Diabetes</FormLabel>
                  <Checkbox
                    name="dm"
                    isChecked={formData.dm}
                    onChange={handleInputChange}
                  >
                    Possui Diabetes
                  </Checkbox>
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel>Hipertensão</FormLabel>
                  <Checkbox
                    name="has"
                    isChecked={formData.has}
                    onChange={handleInputChange}
                  >
                    Possui Hipertensão
                  </Checkbox>
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          <Button
            type="submit"
            colorScheme="blue"
            size="lg"
            width="full"
            mt={6}
      isLoading={isSubmitting}
            loadingText="Classificando..."
            isDisabled={!isModelLoaded}
          >
            {isModelLoaded ? 'Classificar' : 'Carregando modelo...'}
          </Button>

          {resultado && (
            <Box
              ref={resultadoRef}  /* Adicione esta linha */
              mt={6}
              p={6}
              borderRadius="lg"
              bg="blue.50"
              borderWidth={1}
              borderColor="blue.200"
            >
              <Heading as="h3" size="md" mb={4}>
                Resultado da Avaliação
              </Heading>

              <Text fontSize="lg" fontWeight="bold" color="blue.700">
                Classificação: {resultado.classification}
              </Text>

              <Text fontSize="md" color="gray.600" mt={2}>
                Creatinina Sérica estimada: {resultado.creatinina.toFixed(2)} mg/dL
                <Text as="span" fontSize="sm" color="gray.500" ml={2}>
                  (Valor de referência: {formData.sexo === "F" ? "0.5 - 1.1" : "0.7 - 1.2"} mg/dL)
                </Text>
              </Text>

              <Text fontSize="md" color="gray.600" mt={2}>
                Taxa de Filtração Glomerular estimada: {resultado.tfg.toFixed(1)} mL/min/1.73m²
                <Text as="span" fontSize="sm" color="gray.500" ml={2}>
                  (Valor de referência: {'>'}90 mL/min/1.73m²)
                </Text>
              </Text>

              {resultado.tfg < 60 && (
                <Text fontSize="sm" color="red.600" mt={1}>
                  TFG reduzida: Indicativo de doença renal crônica se persistente por {'>'}3 meses
                </Text>
              )}

              {resultado.riskFactors.length > 0 && (
                <Box mt={3}>
                  <Text fontSize="sm" fontWeight="medium" color="yellow.700">
                    Fatores de risco identificados:
                  </Text>
                  <Text fontSize="sm" color="yellow.700">
                    {resultado.riskFactors.join(", ")}
                  </Text>
                </Box>
              )}

              <Box mt={4}>
                <Text fontSize="sm" fontWeight="bold" mb={2}>
                  Probabilidades por estágio:
                </Text>
                {CLASS_NAMES.map((className, index) => (
                  <Box
                    key={index}
                    display="flex"
                    alignItems="center"
                    mb={2}
                  >
                    <Text fontSize="sm" minWidth="200px">
                      {className}
                    </Text>
                    <Box
                      flex="1"
                      ml={4}
                      position="relative"
                    >
                      <Box
                        w={`${resultado.probabilities[index] * 100}%`}
                        h="20px"
                        bg="blue.400"
                        borderRadius="sm"
                        transition="width 0.5s"
                      />
                      <Text
                        position="absolute"
                        right="0"
                        top="0"
                        fontSize="sm"
                        color="gray.600"
                      >
                        {(resultado.probabilities[index] * 100).toFixed(1)}%
                      </Text>
                    </Box>
                  </Box>
                ))}
              </Box>

              <Box mt={6}>
                <Heading as="h4" size="sm" mb={2}>
                  Recomendações:
                </Heading>
                <Text fontSize="sm" color="gray.700">
                  {resultado.classification.includes("G1") ?
                    "Acompanhamento médico regular. Mantenha hábitos saudáveis e controle os fatores de risco." :
                   resultado.classification.includes("G2") ?
                    "Acompanhamento médico regular. Controle rigoroso dos fatores de risco para progressão da DRC." :
                   resultado.classification.includes("G3") ?
                    "Acompanhamento com nefrologista recomendado. Controle rigoroso de pressão arterial, diabetes e outros fatores de risco." :
                   resultado.classification.includes("G4") ?
                    "Acompanhamento nefrológico frequente. Preparação e orientação sobre terapias de substituição renal. Controle rigoroso dos fatores de risco." :
                    "Acompanhamento nefrológico urgente. Preparação imediata para terapia renal substitutiva."}
                </Text>
                {(resultado.classification.includes("G3") ||
                  resultado.classification.includes("G4") ||
                  resultado.classification.includes("G5")) && (
                  <Text fontSize="sm" color="red.600" mt={2}>
                    Atenção: Encaminhamento para nefrologista é necessário.
                  </Text>
                )}
                {resultado.classification.includes("G5") && (
                  <Text fontSize="sm" color="red.600" mt={2}>
                    URGENTE: Avaliação imediata para início de terapia renal substitutiva.
                  </Text>
                )}
              </Box>
            </Box>
          )}
        </VStack>
      </form>
    </VStack>
  );
}
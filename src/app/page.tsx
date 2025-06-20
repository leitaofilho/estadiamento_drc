// src/app/page.tsx
'use client'

import { Box, Container, VStack, Heading, Text } from '@chakra-ui/react'
import DRCForm from './components/DRCForm'

export default function Home() {
  return (
    <Box>
      {/* Header com gradiente */}
      <Box
        w="full"
        bgGradient="linear(to-r, blue.600, purple.500)"
        py={16}
        mb={10}
      >
        <Container maxW="container.md">
          <VStack spacing={4}>
            <Heading
              as="h1"
              size="xl"
              color="white"
              fontWeight="bold"
              textAlign="center"
            >
              Estadiamento e Classificação da DRC
            </Heading>
            <VStack spacing={1}>
              <Text
                fontSize="2xl"
                color="whiteAlpha.900"
                textAlign="center"
                maxW="container.sm"
              >
                Avaliação para Doença Renal Crônica
              </Text>
              <Text
                fontSize="sm"
                color="whiteAlpha.800"
                textAlign="center"
              >
                ©2025 Jalila Andréa Sampaio Bittencourt, Allan Kardec Duailibe Barros Filho, Antonio de Sousa Leitão Filho,
                Yuri Armin Crispim de Moraes, Naruna Aritana Costa Melo, Margareth Santos Costa Penha e Aline Santana Figueredo
              </Text>
            </VStack>
          </VStack>
        </Container>
      </Box>

      {/* Conteúdo do formulário */}
      <Container maxW="container.md" pb={10}>
        <DRCForm />
      </Container>
    </Box>
  )
}
// src/app/page.tsx
'use client'

import { Box, Container, VStack, Heading, Text } from '@chakra-ui/react'
import DRCForm from './components/DRCForm'

export default function Home() {
  return (
    <Container maxW="container.md" py={10}>
      <VStack spacing={8} align="stretch">
        <Box textAlign="center">
          <Heading as="h1" size="xl" mb={2}>
            Calculadora de Estadiamento da DRC
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Avaliação para Doença Renal Crônica
          </Text>
        </Box>

        <DRCForm />
      </VStack>
    </Container>
  )
}
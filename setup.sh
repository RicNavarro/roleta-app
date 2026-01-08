#!/bin/bash

echo "🎰 Configurando Roleta App no Pop OS"
echo "===================================="
echo ""

# Cores para output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 1. Verificar se Bun está instalado
echo -e "${BLUE}[1/5]${NC} Verificando instalação do Bun..."
if ! command -v bun &> /dev/null; then
    echo "Bun não encontrado. Instalando..."
    curl -fsSL https://bun.sh/install | bash
    
    # Adicionar ao PATH
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
    
    # Adicionar ao .bashrc permanentemente
    if ! grep -q "BUN_INSTALL" ~/.bashrc; then
        echo 'export BUN_INSTALL="$HOME/.bun"' >> ~/.bashrc
        echo 'export PATH="$BUN_INSTALL/bin:$PATH"' >> ~/.bashrc
    fi
    
    echo -e "${GREEN}✓${NC} Bun instalado com sucesso!"
else
    echo -e "${GREEN}✓${NC} Bun já está instalado"
fi

# 2. Criar estrutura de pastas
echo -e "${BLUE}[2/5]${NC} Criando estrutura de pastas..."
mkdir -p src public
echo -e "${GREEN}✓${NC} Estrutura criada"

# 3. Instalar dependências
echo -e "${BLUE}[3/5]${NC} Instalando dependências..."
bun install
echo -e "${GREEN}✓${NC} Dependências instaladas"

# 4. Verificar arquivos criados
echo -e "${BLUE}[4/5]${NC} Verificando arquivos..."
FILES=("src/App.tsx" "src/index.tsx" "public/index.html" "server.ts" "package.json" "tsconfig.json")
ALL_OK=true

for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo -e "${GREEN}✓${NC} $file"
    else
        echo -e "❌ $file não encontrado"
        ALL_OK=false
    fi
done

# 5. Instruções finais
echo ""
echo -e "${BLUE}[5/5]${NC} Configuração concluída!"
echo ""
echo "===================================="
echo -e "${GREEN}🎉 Tudo pronto!${NC}"
echo "===================================="
echo ""
echo "Para iniciar a aplicação, execute:"
echo -e "${BLUE}bun run dev${NC}"
echo ""
echo "Depois acesse no navegador:"
echo -e "${BLUE}http://localhost:3000${NC}"
echo ""
echo "===================================="
echo ""

if [ "$ALL_OK" = true ]; then
    echo -e "${GREEN}Todos os arquivos foram criados com sucesso!${NC}"
    echo ""
    read -p "Deseja iniciar o servidor agora? (s/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Ss]$ ]]; then
        echo "Iniciando servidor..."
        bun run dev
    fi
else
    echo "⚠️  Alguns arquivos estão faltando. Verifique a instalação."
fi
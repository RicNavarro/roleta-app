# 🎰 Roleta Personalizada

![Bun](https://img.shields.io/badge/Bun-000000?style=for-the-badge&logo=bun&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)

Crie sorteios justos e personalizados: ajuste chances, agrupe opções, salve tudo localmente.

---

## O que faz
- Animação suave de 7s com desaceleração natural
- Sorteio justo por pesos; parada aleatória
- Grupos dentro de grupos com pesos relativos
- Crie quantas roletas quiser; troca pelo menu suspenso
- Sidebar ocultável, overlay em telas < 1200 px
- Sons de tick e vitória; aceita upload de MP3
- Simule 5 000 sorteios para conferir a matemática
- Tudo persiste no localStorage

---

## Instalar
Precisa do [Bun](https://bun.sh).

```bash
git clone https://github.com/seu-usuario/roleta-app.git
cd roleta-app
bun install
bun run dev
```
Acesse http://localhost:3000

---

## Como usar
1. A página abre com 4 fatias de exemplo  
2. Edite nome, cor ou peso; clique **GIRAR**  
3. Use **+ Grupo** e **+ Adicionar Fatia ao Grupo** para categorias  
4. No menu suspenso: crie, duplique ou exclua roletas  
5. Em configurações, faça upload de MP3 para tick ou vitória  

---

## Dados
Ficam em `roulettesData` no localStorage (limite ~5–10 MB).  
Resetar:
```javascript
localStorage.removeItem('roulettesData');
location.reload();
```

---

## Tecnologias
Bun, React, TypeScript, Canvas API, localStorage, Web Audio API

---
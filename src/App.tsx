import React, { useState, useEffect, useRef } from 'react';

interface Slice {
  id: string;
  name: string;
  color: string;
  weight: number;
  groupId: string | null;
}

interface Group {
  id: string;
  name: string;
  weight: number;
  collapsed: boolean;
  parentGroupId: string | null;
  color: string;
}

interface Roulette {
  id: string;
  name: string;
  slices: Slice[];
  groups: Group[];
  createdAt: number;
  lastModified: number;
}

interface RoulettesData {
  roulettes: { [key: string]: Roulette };
  currentRouletteId: string;
}

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  
  const [slices, setSlices] = useState<Slice[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [roulettes, setRoulettes] = useState<{ [key: string]: Roulette }>({});
  const [currentRouletteId, setCurrentRouletteId] = useState<string>('');
  const [currentRouletteName, setCurrentRouletteName] = useState<string>('');
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [simulationResults, setSimulationResults] = useState<string | null>(null);
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // Carregar dados do localStorage
  useEffect(() => {
    const savedData = localStorage.getItem('roulettesData');
    
    if (savedData) {
      const data: RoulettesData = JSON.parse(savedData);
      setRoulettes(data.roulettes);
      setCurrentRouletteId(data.currentRouletteId);
      
      const currentRoulette = data.roulettes[data.currentRouletteId];
      if (currentRoulette) {
        setSlices(currentRoulette.slices);
        setGroups(currentRoulette.groups);
        setCurrentRouletteName(currentRoulette.name);
      }
    } else {
      // Criar roleta inicial
      const initialId = Date.now().toString();
      const initialSlices: Slice[] = [
        { id: '1', name: 'Opção 1', color: '#FF6B6B', weight: 3, groupId: null },
        { id: '2', name: 'Opção 2', color: '#4ECDC4', weight: 2, groupId: null },
        { id: '3', name: 'Opção 3', color: '#45B7D1', weight: 1, groupId: null },
        { id: '4', name: 'Opção 4', color: '#FFA07A', weight: 4, groupId: null },
      ];
      
      const initialRoulette: Roulette = {
        id: initialId,
        name: 'Roleta Principal',
        slices: initialSlices,
        groups: [],
        createdAt: Date.now(),
        lastModified: Date.now()
      };
      
      setRoulettes({ [initialId]: initialRoulette });
      setCurrentRouletteId(initialId);
      setSlices(initialSlices);
      setGroups([]);
      setCurrentRouletteName('Roleta Principal');
    }
  }, []);

  // Auto-save com debounce
  useEffect(() => {
    if (!currentRouletteId || Object.keys(roulettes).length === 0) return;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = window.setTimeout(() => {
      const updatedRoulettes = {
        ...roulettes,
        [currentRouletteId]: {
          ...roulettes[currentRouletteId],
          slices,
          groups,
          name: currentRouletteName,
          lastModified: Date.now()
        }
      };
      
      const dataToSave: RoulettesData = {
        roulettes: updatedRoulettes,
        currentRouletteId
      };
      
      localStorage.setItem('roulettesData', JSON.stringify(dataToSave));
      setRoulettes(updatedRoulettes);
    }, 500);
    
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [slices, groups, currentRouletteName, currentRouletteId, roulettes]);

  const getExpandedSlices = (): Slice[] => {
    const orderedSlices: Slice[] = [];
    const processedGroups = new Set<string>();
    
    slices.filter(s => !s.groupId).forEach(slice => {
      orderedSlices.push(slice);
    });
    
    slices.forEach(slice => {
      if (slice.groupId && !processedGroups.has(slice.groupId)) {
        processedGroups.add(slice.groupId);
        const groupSlices = slices.filter(s => s.groupId === slice.groupId);
        orderedSlices.push(...groupSlices);
      }
    });
    
    const getEffectiveWeight = (slice: Slice): number => {
      if (!slice.groupId) return slice.weight;
      
      const group = groups.find(g => g.id === slice.groupId);
      if (!group) return slice.weight;
      
      const groupSlices = slices.filter(s => s.groupId === slice.groupId);
      const groupTotalWeight = groupSlices.reduce((sum, s) => sum + s.weight, 0);
      const relativeWeight = slice.weight / groupTotalWeight;
      
      if (group.parentGroupId) {
        const parentGroup = groups.find(g => g.id === group.parentGroupId);
        if (parentGroup) {
          const siblingGroups = groups.filter(g => g.parentGroupId === group.parentGroupId);
          const parentTotalWeight = siblingGroups.reduce((sum, g) => sum + g.weight, 0);
          const parentRelativeWeight = group.weight / parentTotalWeight;
          
          const tempGroupAsSlice: Slice = {
            id: group.id,
            name: group.name,
            color: group.color,
            weight: parentGroup.weight * parentRelativeWeight,
            groupId: group.parentGroupId
          };
          
          return relativeWeight * group.weight * (getEffectiveWeight(tempGroupAsSlice) / group.weight);
        }
      }
      
      return relativeWeight * group.weight;
    };
    
    const result: Slice[] = orderedSlices.map(slice => ({
      ...slice,
      weight: getEffectiveWeight(slice)
    }));
    
    return result;
  };

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const expandedSlices = getExpandedSlices();
    if (expandedSlices.length === 0) return;

    const totalWeight = expandedSlices.reduce((sum, s) => sum + s.weight, 0);
    let currentAngle = rotation;

    const sliceAngles: { slice: Slice; startAngle: number; endAngle: number }[] = [];

    expandedSlices.forEach((slice) => {
      const sliceAngle = (slice.weight / totalWeight) * 2 * Math.PI;

      sliceAngles.push({
        slice,
        startAngle: currentAngle,
        endAngle: currentAngle + sliceAngle
      });

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
      ctx.closePath();

      ctx.fillStyle = slice.color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      const sliceAngleDegrees = (sliceAngle * 180) / Math.PI;
      let fontSize = Math.max(10, Math.min(20, sliceAngleDegrees * 0.15));
      if (slice.name.length > 15) {
        fontSize *= Math.max(0.6, 15 / slice.name.length);
      }

      const textAngle = currentAngle + sliceAngle / 2;
      const textX = centerX + Math.cos(textAngle) * (radius * 0.7);
      const textY = centerY + Math.sin(textAngle) * (radius * 0.7);

      ctx.save();
      ctx.translate(textX, textY);
      // G1: Inverter orientação do texto
      ctx.rotate(textAngle);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${fontSize}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slice.name, 0, 0);
      ctx.restore();

      currentAngle += sliceAngle;
    });

    const groupBoundaries = new Map<string, { start: number; end: number; color: string }>();
    
    sliceAngles.forEach(({ slice, startAngle, endAngle }) => {
      if (slice.groupId) {
        const group = groups.find(g => g.id === slice.groupId);
        if (group) {
          if (!groupBoundaries.has(slice.groupId)) {
            groupBoundaries.set(slice.groupId, { start: startAngle, end: endAngle, color: group.color });
          } else {
            const boundary = groupBoundaries.get(slice.groupId)!;
            boundary.end = endAngle;
          }
        }
      }
    });

    groupBoundaries.forEach((boundary) => {
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + 5, boundary.start, boundary.end);
      ctx.strokeStyle = boundary.color;
      ctx.lineWidth = 6;
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(centerX + radius - 5, centerY);
    ctx.lineTo(centerX + radius + 20, centerY - 15);
    ctx.lineTo(centerX + radius + 20, centerY + 15);
    ctx.closePath();
    ctx.fillStyle = '#FF0000';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [slices, groups, rotation]);

  const addSlice = (groupId: string | null = null) => {
    const newSlice: Slice = {
      id: Date.now().toString(),
      name: `Opção ${slices.length + 1}`,
      color: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
      weight: 1,
      groupId,
    };
    setSlices([...slices, newSlice]);
  };

  const addGroup = (parentGroupId: string | null = null) => {
    const newGroup: Group = {
      id: Date.now().toString(),
      name: `Grupo ${groups.length + 1}`,
      weight: 1,
      collapsed: false,
      parentGroupId,
      color: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
    };
    setGroups([...groups, newGroup]);
  };

  const removeSlice = (id: string) => {
    if (slices.length <= 1) {
      alert('Mantenha pelo menos 1 fatia!');
      return;
    }
    setSlices(slices.filter(s => s.id !== id));
  };

  const removeGroup = (id: string) => {
    const removeGroupRecursive = (groupId: string) => {
      const childGroups = groups.filter(g => g.parentGroupId === groupId);
      childGroups.forEach(child => removeGroupRecursive(child.id));
      setSlices(slices.filter(s => s.groupId !== groupId));
    };
    
    removeGroupRecursive(id);
    setGroups(groups.filter(g => g.id !== id));
  };

  const updateSlice = (id: string, field: keyof Slice, value: string | number) => {
    setSlices(slices.map(s => 
      s.id === id ? { ...s, [field]: value } : s
    ));
  };

  const updateGroup = (id: string, field: keyof Group, value: string | number | boolean) => {
    setGroups(groups.map(g => 
      g.id === id ? { ...g, [field]: value } : g
    ));
  };

  const adjustWeight = (id: string, delta: number, isGroup: boolean = false) => {
    if (isGroup) {
      setGroups(groups.map(g => {
        if (g.id === id) {
          const newWeight = Math.max(1, g.weight + delta);
          return { ...g, weight: newWeight };
        }
        return g;
      }));
    } else {
      setSlices(slices.map(s => {
        if (s.id === id) {
          const newWeight = Math.max(1, s.weight + delta);
          return { ...s, weight: newWeight };
        }
        return s;
      }));
    }
  };

  const createNewRoulette = () => {
    const newId = Date.now().toString();
    const rouletteCount = Object.keys(roulettes).length + 1;
    const newSlices: Slice[] = [
      { id: `${newId}-1`, name: 'Opção 1', color: '#FF6B6B', weight: 3, groupId: null },
      { id: `${newId}-2`, name: 'Opção 2', color: '#4ECDC4', weight: 2, groupId: null },
      { id: `${newId}-3`, name: 'Opção 3', color: '#45B7D1', weight: 1, groupId: null },
      { id: `${newId}-4`, name: 'Opção 4', color: '#FFA07A', weight: 4, groupId: null },
    ];
    
    const newRoulette: Roulette = {
      id: newId,
      name: `Roleta ${rouletteCount}`,
      slices: newSlices,
      groups: [],
      createdAt: Date.now(),
      lastModified: Date.now()
    };
    
    const updatedRoulettes = { ...roulettes, [newId]: newRoulette };
    setRoulettes(updatedRoulettes);
    setCurrentRouletteId(newId);
    setSlices(newSlices);
    setGroups([]);
    setCurrentRouletteName(newRoulette.name);
    setRotation(0);
    setWinner(null);
    setSimulationResults(null);
  };

  const duplicateRoulette = () => {
    if (!currentRouletteId) return;
    
    const newId = Date.now().toString();
    const currentRoulette = roulettes[currentRouletteId];
    
    const duplicatedSlices = currentRoulette.slices.map(s => ({
      ...s,
      id: `${newId}-${s.id}`
    }));
    
    const duplicatedGroups = currentRoulette.groups.map(g => ({
      ...g,
      id: `${newId}-${g.id}`,
      parentGroupId: g.parentGroupId ? `${newId}-${g.parentGroupId}` : null
    }));
    
    const newRoulette: Roulette = {
      id: newId,
      name: `${currentRoulette.name} (Cópia)`,
      slices: duplicatedSlices,
      groups: duplicatedGroups,
      createdAt: Date.now(),
      lastModified: Date.now()
    };
    
    const updatedRoulettes = { ...roulettes, [newId]: newRoulette };
    setRoulettes(updatedRoulettes);
    setCurrentRouletteId(newId);
    setSlices(duplicatedSlices);
    setGroups(duplicatedGroups);
    setCurrentRouletteName(newRoulette.name);
    setRotation(0);
    setWinner(null);
    setSimulationResults(null);
  };

  const deleteRoulette = () => {
    if (Object.keys(roulettes).length <= 1) {
      alert('Você precisa ter pelo menos uma roleta!');
      return;
    }
    
    if (!confirm(`Tem certeza que deseja excluir "${currentRouletteName}"?`)) {
      return;
    }
    
    const updatedRoulettes = { ...roulettes };
    delete updatedRoulettes[currentRouletteId];
    
    const newCurrentId = Object.keys(updatedRoulettes)[0];
    const newCurrent = updatedRoulettes[newCurrentId];
    
    setRoulettes(updatedRoulettes);
    setCurrentRouletteId(newCurrentId);
    setSlices(newCurrent.slices);
    setGroups(newCurrent.groups);
    setCurrentRouletteName(newCurrent.name);
    setRotation(0);
    setWinner(null);
    setSimulationResults(null);
    
    const dataToSave: RoulettesData = {
      roulettes: updatedRoulettes,
      currentRouletteId: newCurrentId
    };
    localStorage.setItem('roulettesData', JSON.stringify(dataToSave));
  };

  const switchRoulette = (rouletteId: string) => {
    if (rouletteId === currentRouletteId) return;
    
    const targetRoulette = roulettes[rouletteId];
    if (!targetRoulette) return;
    
    setCurrentRouletteId(rouletteId);
    setSlices(targetRoulette.slices);
    setGroups(targetRoulette.groups);
    setCurrentRouletteName(targetRoulette.name);
    setRotation(0);
    setWinner(null);
    setSimulationResults(null);
  };

  const runSimulation = () => {
    const expandedSlices = getExpandedSlices();
    if (expandedSlices.length === 0) return;

    const totalWeight = expandedSlices.reduce((sum, s) => sum + s.weight, 0);
    const results = new Map<string, number>();
    const expectedPercentages = new Map<string, number>();

    expandedSlices.forEach(slice => {
      results.set(slice.id, 0);
      expectedPercentages.set(slice.id, (slice.weight / totalWeight) * 100);
    });

    for (let i = 0; i < 5000; i++) {
      const random = Math.random() * totalWeight;
      let accumulated = 0;

      for (const slice of expandedSlices) {
        accumulated += slice.weight;
        if (random <= accumulated) {
          results.set(slice.id, (results.get(slice.id) || 0) + 1);
          break;
        }
      }
    }

    let output = '\n📊 SIMULAÇÃO DE 5000 RODADAS\n';
    output += '═'.repeat(70) + '\n\n';
    output += 'Fatia'.padEnd(20) + 'Esperado'.padEnd(12) + 'Real'.padEnd(12) + 'Diferença\n';
    output += '─'.repeat(70) + '\n';

    expandedSlices.forEach(slice => {
      const expected = expectedPercentages.get(slice.id) || 0;
      const actual = ((results.get(slice.id) || 0) / 5000) * 100;
      const difference = actual - expected;
      const diffStr = (difference >= 0 ? '+' : '') + difference.toFixed(2) + '%';
      
      let indicator = '✓';
      if (Math.abs(difference) >= 2) indicator = '⚠️';
      if (Math.abs(difference) >= 3) indicator = '❌';

      output += `${slice.name.padEnd(20)}${expected.toFixed(2)}%`.padEnd(32);
      output += `${actual.toFixed(2)}%`.padEnd(12);
      output += `${diffStr.padEnd(10)} ${indicator}\n`;
    });

    output += '\n' + '═'.repeat(70);
    output += '\n✓ < 1% | ⚠️ 2-3% | ❌ > 3%\n';

    console.log(output);
    setSimulationResults(output);
    alert('Simulação completa! Veja os resultados no console (F12) e abaixo da roleta.');
  };

  const spin = async () => {
    if (isSpinning) return;

    const expandedSlices = getExpandedSlices();
    if (expandedSlices.length === 0) return;

    setIsSpinning(true);
    setWinner(null);

    if (rotation !== 0) {
      const resetDuration = 500;
      const resetStartTime = performance.now();
      const startRotation = rotation;

      await new Promise<void>((resolve) => {
        const resetAnimate = (currentTime: number) => {
          const elapsed = currentTime - resetStartTime;
          const progress = Math.min(elapsed / resetDuration, 1);

          const easeInOut = progress < 0.5 
            ? 2 * progress * progress 
            : 1 - Math.pow(-2 * progress + 2, 2) / 2;

          const currentRotation = startRotation * (1 - easeInOut);
          setRotation(currentRotation);

          if (progress < 1) {
            animationRef.current = requestAnimationFrame(resetAnimate);
          } else {
            setRotation(0);
            resolve();
          }
        };

        animationRef.current = requestAnimationFrame(resetAnimate);
      });
    }

    const totalWeight = expandedSlices.reduce((sum, s) => sum + s.weight, 0);
    const random = Math.random() * totalWeight;
    let accumulated = 0;
    let selectedSlice = expandedSlices[0];

    for (const slice of expandedSlices) {
      accumulated += slice.weight;
      if (random <= accumulated) {
        selectedSlice = slice;
        break;
      }
    }

    let angleSum = 0;
    let targetAngle = 0;
    
    for (const slice of expandedSlices) {
      const sliceAngle = (slice.weight / totalWeight) * 360;
      if (slice.id === selectedSlice.id) {
        const randomOffset = (Math.random() - 0.5) * 0.8 * sliceAngle;
        targetAngle = angleSum + sliceAngle / 2 + randomOffset;
        break;
      }
      angleSum += sliceAngle;
    }

    const spins = 5;
    const finalRotation = (spins * 360 + (360 - targetAngle)) * (Math.PI / 180);
    
    const duration = 7000;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentRotation = finalRotation * easeOut;

      setRotation(currentRotation);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        setWinner(selectedSlice.name);
        animationRef.current = null;
      }
    };

    animationRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const expandedSlices = getExpandedSlices();
  const totalWeight = expandedSlices.reduce((sum, s) => sum + s.weight, 0);

  const renderGroup = (group: Group, depth: number): React.ReactNode => {
    const groupSlices = slices.filter(s => s.groupId === group.id);
    const childGroups = groups.filter(g => g.parentGroupId === group.id);
    const groupTotalWeight = groupSlices.reduce((sum, s) => s.weight, 0);
    const groupPercentage = ((group.weight / totalWeight) * 100).toFixed(1);
    const indentStyle = { marginLeft: `${depth * 20}px` };

    return (
      <div key={group.id} style={{ ...styles.groupContainer, ...indentStyle }}>
        <div style={styles.groupHeader}>
          <button
            onClick={() => updateGroup(group.id, 'collapsed', !group.collapsed)}
            style={styles.collapseButton}
          >
            {group.collapsed ? '▶' : '▼'}
          </button>
          <input
            type="text"
            value={group.name}
            onChange={(e) => updateGroup(group.id, 'name', e.target.value)}
            style={styles.groupNameInput}
          />
          <input
            type="color"
            value={group.color}
            onChange={(e) => updateGroup(group.id, 'color', e.target.value)}
            style={styles.colorInput}
            title="Cor do contorno do grupo"
          />
          <button
            onClick={() => removeGroup(group.id)}
            style={styles.removeButton}
          >
            ×
          </button>
        </div>

        <div style={styles.weightRow}>
          <label style={styles.label}>
            Peso do Grupo: {group.weight} ({groupPercentage}% da roleta)
          </label>
          <div style={styles.weightControls}>
            <button
              onClick={() => adjustWeight(group.id, -1, true)}
              style={styles.weightButton}
            >
              -
            </button>
            <input
              type="number"
              min="1"
              value={group.weight}
              onChange={(e) => updateGroup(group.id, 'weight', parseInt(e.target.value) || 1)}
              style={styles.weightInput}
            />
            <button
              onClick={() => adjustWeight(group.id, 1, true)}
              style={styles.weightButton}
            >
              +
            </button>
          </div>
        </div>

        {!group.collapsed && (
          <div style={styles.groupSlices}>
            {groupSlices.map((slice) => {
              const slicePercentageInGroup = groupTotalWeight > 0 
                ? ((slice.weight / groupTotalWeight) * 100).toFixed(1)
                : '0.0';
              const effectiveWeightInRoulette = groupTotalWeight > 0
                ? (slice.weight / groupTotalWeight) * group.weight
                : 0;
              const effectivePercentageInRoulette = ((effectiveWeightInRoulette / totalWeight) * 100).toFixed(1);
              
              return (
                <div key={slice.id} style={styles.sliceItem}>
                  <div style={styles.sliceHeader}>
                    <input
                      type="text"
                      value={slice.name}
                      onChange={(e) => updateSlice(slice.id, 'name', e.target.value)}
                      style={styles.nameInput}
                    />
                    <button
                      onClick={() => removeSlice(slice.id)}
                      style={styles.removeButton}
                    >
                      ×
                    </button>
                  </div>

                  <div style={styles.colorRow}>
                    <label style={styles.label}>Cor:</label>
                    <input
                      type="color"
                      value={slice.color}
                      onChange={(e) => updateSlice(slice.id, 'color', e.target.value)}
                      style={styles.colorInput}
                    />
                  </div>

                  <div style={styles.weightRow}>
                    <label style={styles.label}>
                      Peso: {slice.weight} ({slicePercentageInGroup}% do grupo, {effectivePercentageInRoulette}% da roleta)
                    </label>
                    <div style={styles.weightControls}>
                      <button
                        onClick={() => adjustWeight(slice.id, -1)}
                        style={styles.weightButton}
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={slice.weight}
                        onChange={(e) => updateSlice(slice.id, 'weight', parseInt(e.target.value) || 1)}
                        style={styles.weightInput}
                      />
                      <button
                        onClick={() => adjustWeight(slice.id, 1)}
                        style={styles.weightButton}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            
            {childGroups.map(childGroup => renderGroup(childGroup, depth + 1))}
            
            <button
              onClick={() => addSlice(group.id)}
              style={styles.addSliceToGroup}
            >
              + Adicionar Fatia ao Grupo
            </button>
            <button
              onClick={() => addGroup(group.id)}
              style={{...styles.addSliceToGroup, background: '#66BB6A'}}
            >
              + Adicionar Sub-grupo
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={styles.container}>
      {/* F1: Navbar */}
      <div style={styles.navbar}>
        <div style={styles.navbarContent}>
          <select
            value={currentRouletteId}
            onChange={(e) => switchRoulette(e.target.value)}
            style={styles.rouletteSelect}
          >
            {Object.values(roulettes).map(roulette => (
              <option key={roulette.id} value={roulette.id}>
                {roulette.name}
              </option>
            ))}
          </select>
          
          <input
            type="text"
            value={currentRouletteName}
            onChange={(e) => setCurrentRouletteName(e.target.value.slice(0, 50))}
            style={styles.rouletteNameInput}
            placeholder="Nome da roleta"
          />
          
          <div style={styles.navbarButtons}>
            <button onClick={createNewRoulette} style={styles.navButton} title="Nova Roleta">
              + Nova
            </button>
            <button onClick={duplicateRoulette} style={styles.navButton} title="Duplicar Roleta Atual">
              📋 Duplicar
            </button>
            <button 
              onClick={deleteRoulette} 
              style={{...styles.navButton, ...styles.deleteButton}} 
              title="Excluir Roleta Atual"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>

      {/* G2: Título movido para dentro do main, junto com a roleta */}
      <div style={styles.main}>
        <div style={styles.canvasContainer}>
          <h1 style={styles.title}>🎰 Roleta Personalizada</h1>
          
          <canvas
            ref={canvasRef}
            width={500}
            height={500}
            style={styles.canvas}
          />
          <button
            onClick={spin}
            disabled={isSpinning}
            style={{
              ...styles.spinButton,
              opacity: isSpinning ? 0.6 : 1,
              cursor: isSpinning ? 'not-allowed' : 'pointer'
            }}
          >
            {isSpinning ? 'Girando...' : 'GIRAR'}
          </button>
          <button
            onClick={runSimulation}
            disabled={isSpinning}
            style={{
              ...styles.simulateButton,
              opacity: isSpinning ? 0.6 : 1,
              cursor: isSpinning ? 'not-allowed' : 'pointer'
            }}
          >
            📊 Simular 5000 Rodadas
          </button>
          {winner && (
            <div style={styles.winner}>
              🎉 Vencedor: <strong>{winner}</strong>
            </div>
          )}
          {simulationResults && (
            <div style={styles.simulationResults}>
              <pre>{simulationResults}</pre>
            </div>
          )}
        </div>

        {/* G3 & G4: Sidebar com botão de ocultar e modo overlay em mobile */}
        {sidebarVisible && (
          <>
            {isMobile && (
              <div 
                style={styles.backdrop} 
                onClick={() => setSidebarVisible(false)}
              />
            )}
            <div style={isMobile ? styles.sidebarMobile : styles.sidebar}>
              <div style={styles.sidebarHeader}>
                <h2 style={styles.sidebarTitle}>Configurações</h2>
                <button 
                  onClick={() => setSidebarVisible(false)}
                  style={styles.hideSidebarButton}
                  title="Ocultar configurações"
                >
                  👁️
                </button>
              </div>

              <div style={styles.headerButtons}>
                <button onClick={() => addGroup(null)} style={styles.addButton}>
                  + Grupo
                </button>
                <button onClick={() => addSlice(null)} style={styles.addButton}>
                  + Fatia
                </button>
              </div>

              <div style={styles.slicesList}>
                {slices.filter(s => !s.groupId).map((slice) => {
                  const percentage = ((slice.weight / totalWeight) * 100).toFixed(1);
                  return (
                    <div key={slice.id} style={styles.sliceItem}>
                      <div style={styles.sliceHeader}>
                        <input
                          type="text"
                          value={slice.name}
                          onChange={(e) => updateSlice(slice.id, 'name', e.target.value)}
                          style={styles.nameInput}
                        />
                        <button
                          onClick={() => removeSlice(slice.id)}
                          style={styles.removeButton}
                        >
                          ×
                        </button>
                      </div>

                      <div style={styles.colorRow}>
                        <label style={styles.label}>Cor:</label>
                        <input
                          type="color"
                          value={slice.color}
                          onChange={(e) => updateSlice(slice.id, 'color', e.target.value)}
                          style={styles.colorInput}
                        />
                      </div>

                      <div style={styles.weightRow}>
                        <label style={styles.label}>
                          Peso: {slice.weight} ({percentage}%)
                        </label>
                        <div style={styles.weightControls}>
                          <button
                            onClick={() => adjustWeight(slice.id, -1)}
                            style={styles.weightButton}
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={slice.weight}
                            onChange={(e) => updateSlice(slice.id, 'weight', parseInt(e.target.value) || 1)}
                            style={styles.weightInput}
                          />
                          <button
                            onClick={() => adjustWeight(slice.id, 1)}
                            style={styles.weightButton}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {groups.filter(g => !g.parentGroupId).map((group) => renderGroup(group, 0))}
              </div>
            </div>
          </>
        )}

        {/* G3: Aba lateral quando sidebar está oculta (apenas desktop) */}
        {!sidebarVisible && !isMobile && (
          <div 
            style={styles.sidebarTab}
            onClick={() => setSidebarVisible(true)}
            title="Mostrar configurações"
          >
            <span style={styles.tabIcon}>👁️</span>
          </div>
        )}

        {/* G4: Botão flutuante em mobile */}
        {!sidebarVisible && isMobile && (
          <button
            style={styles.floatingButton}
            onClick={() => setSidebarVisible(true)}
            title="Mostrar configurações"
          >
            👁️
          </button>
        )}
      </div>
    </div>
  );
};

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    minHeight: '100vh',
    padding: '20px',
    paddingTop: '100px',
  },
  navbar: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    background: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(10px)',
    boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
    zIndex: 1000,
    padding: '15px 20px',
  },
  navbarContent: {
    maxWidth: '1400px',
    margin: '0 auto',
    display: 'flex',
    gap: '15px',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  rouletteSelect: {
    padding: '10px 15px',
    fontSize: '1rem',
    border: '2px solid #667eea',
    borderRadius: '8px',
    background: '#fff',
    cursor: 'pointer',
    minWidth: '200px',
    fontWeight: '600',
  },
  rouletteNameInput: {
    flex: 1,
    padding: '10px 15px',
    fontSize: '1rem',
    border: '2px solid #ddd',
    borderRadius: '8px',
    minWidth: '200px',
    fontWeight: '500',
  },
  navbarButtons: {
    display: 'flex',
    gap: '10px',
  },
  navButton: {
    padding: '10px 20px',
    fontSize: '0.95rem',
    fontWeight: 'bold',
    color: '#fff',
    background: '#667eea',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background 0.2s',
    whiteSpace: 'nowrap',
  },
  deleteButton: {
    background: '#f44336',
  },
  title: {
    color: '#fff',
    fontSize: '2.5rem',
    textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
    marginBottom: '30px',
  },
  main: {
    display: 'flex',
    gap: '30px',
    maxWidth: '1400px',
    margin: '0 auto',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    position: 'relative',
  },
  main: {
    display: 'flex',
    gap: '30px',
    maxWidth: '1400px',
    margin: '0 auto',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  canvasContainer: {
    flex: '1',
    minWidth: '500px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '20px',
  },
  canvas: {
    background: '#fff',
    borderRadius: '50%',
    boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
  },
  spinButton: {
    padding: '15px 60px',
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#fff',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    border: 'none',
    borderRadius: '50px',
    boxShadow: '0 5px 15px rgba(0,0,0,0.3)',
    transition: 'transform 0.2s',
  },
  simulateButton: {
    padding: '12px 40px',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#fff',
    background: 'linear-gradient(135deg, #FFA726 0%, #FB8C00 100%)',
    border: 'none',
    borderRadius: '50px',
    boxShadow: '0 5px 15px rgba(0,0,0,0.3)',
    transition: 'transform 0.2s',
  },
  winner: {
    padding: '15px 30px',
    background: '#4CAF50',
    color: '#fff',
    fontSize: '1.3rem',
    borderRadius: '10px',
    boxShadow: '0 5px 15px rgba(0,0,0,0.2)',
  },
  simulationResults: {
    padding: '20px',
    background: '#fff',
    color: '#333',
    fontSize: '0.9rem',
    borderRadius: '10px',
    boxShadow: '0 5px 15px rgba(0,0,0,0.2)',
    maxWidth: '600px',
    overflowX: 'auto',
  },
  sidebar: {
    flex: '0 0 400px',
    background: '#fff',
    borderRadius: '15px',
    padding: '25px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
    maxHeight: '800px',
    display: 'flex',
    flexDirection: 'column',
    transition: 'transform 0.3s ease',
  },
  sidebarMobile: {
    position: 'fixed',
    right: 0,
    top: 0,
    bottom: 0,
    width: '90%',
    maxWidth: '400px',
    background: '#fff',
    padding: '25px',
    boxShadow: '-5px 0 30px rgba(0,0,0,0.3)',
    overflowY: 'auto',
    zIndex: 2001,
    animation: 'slideIn 0.3s ease',
  },
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.5)',
    zIndex: 2000,
  },
  sidebarTab: {
    position: 'fixed',
    right: 0,
    top: '50%',
    transform: 'translateY(-50%)',
    width: '50px',
    height: '120px',
    background: 'rgba(102, 126, 234, 0.9)',
    borderTopLeftRadius: '15px',
    borderBottomLeftRadius: '15px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '-3px 0 10px rgba(0,0,0,0.2)',
    transition: 'background 0.2s',
    zIndex: 999,
  },
  tabIcon: {
    fontSize: '1.5rem',
    color: '#fff',
  },
  floatingButton: {
    position: 'fixed',
    bottom: '30px',
    right: '30px',
    width: '60px',
    height: '60px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    border: 'none',
    fontSize: '1.8rem',
    cursor: 'pointer',
    boxShadow: '0 5px 20px rgba(0,0,0,0.3)',
    zIndex: 999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    paddingBottom: '15px',
    borderBottom: '2px solid #eee',
  },
  hideSidebarButton: {
    width: '35px',
    height: '35px',
    background: '#667eea',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    fontSize: '1.2rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarTitle: {
    fontSize: '1.5rem',
    color: '#333',
  },
  headerButtons: {
    display: 'flex',
    gap: '10px',
  },
  addButton: {
    padding: '8px 15px',
    background: '#4CAF50',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.9rem',
  },
  slicesList: {
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  sliceItem: {
    padding: '15px',
    background: '#f9f9f9',
    borderRadius: '10px',
    border: '1px solid #ddd',
  },
  groupContainer: {
    padding: '15px',
    background: '#e8f5e9',
    borderRadius: '10px',
    border: '2px solid #4CAF50',
  },
  groupHeader: {
    display: 'flex',
    gap: '10px',
    marginBottom: '10px',
    alignItems: 'center',
  },
  collapseButton: {
    width: '30px',
    height: '30px',
    background: '#4CAF50',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    fontSize: '1rem',
  },
  groupNameInput: {
    flex: 1,
    padding: '8px',
    fontSize: '1rem',
    fontWeight: 'bold',
    border: '2px solid #4CAF50',
    borderRadius: '5px',
    background: '#fff',
  },
  groupSlices: {
    marginTop: '15px',
    paddingLeft: '15px',
    borderLeft: '3px solid #4CAF50',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  addSliceToGroup: {
    padding: '10px',
    background: '#81C784',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.9rem',
  },
  sliceHeader: {
    display: 'flex',
    gap: '10px',
    marginBottom: '10px',
  },
  nameInput: {
    flex: 1,
    padding: '8px',
    fontSize: '1rem',
    border: '1px solid #ddd',
    borderRadius: '5px',
  },
  removeButton: {
    width: '30px',
    height: '30px',
    background: '#f44336',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    fontSize: '1.5rem',
    cursor: 'pointer',
    lineHeight: '1',
  },
  colorRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '10px',
  },
  label: {
    fontSize: '0.9rem',
    color: '#555',
    fontWeight: '500',
  },
  colorInput: {
    width: '60px',
    height: '35px',
    border: '1px solid #ddd',
    borderRadius: '5px',
    cursor: 'pointer',
  },
  weightRow: {
    marginBottom: '10px',
  },
  weightControls: {
    display: 'flex',
    gap: '10px',
    marginTop: '8px',
  },
  weightButton: {
    width: '35px',
    height: '35px',
    background: '#667eea',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    fontSize: '1.2rem',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  weightInput: {
    flex: 1,
    padding: '8px',
    fontSize: '1rem',
    border: '1px solid #ddd',
    borderRadius: '5px',
    textAlign: 'center',
  },
};

export default App;
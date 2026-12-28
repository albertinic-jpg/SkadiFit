import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line, Text as SvgText } from 'react-native-svg';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

interface PerfilSaude {
  usuario_id: string;
  altura_cm: number | null;
  peso_meta_kg: number | null;
  bf_meta_pct: number | null;
}

interface Medicao {
  id: string;
  peso_kg: number;
  gordura_pct: number | null;
  registrado_em: string;
}

export default function PerfilTab() {
  const { colors, mode, toggleTheme } = useTheme();
  const isDark = mode === 'dark';

  const [email, setEmail] = useState<string>('');
  const [perfil, setPerfil] = useState<PerfilSaude | null>(null);
  const [medicoes, setMedicoes] = useState<Medicao[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Alternador do gráfico
  const [metricaGrafico, setMetricaGrafico] = useState<'peso' | 'bf'>('peso');

  // Modal de nova medição
  const [medicaoOpen, setMedicaoOpen] = useState(false);
  const [pesoInput, setPesoInput] = useState('');
  const [bfInput, setBfInput] = useState('');
  const [savingMedicao, setSavingMedicao] = useState(false);

  // Modal de metas e altura
  const [metaOpen, setMetaOpen] = useState(false);
  const [alturaInput, setAlturaInput] = useState('');
  const [pesoMetaInput, setPesoMetaInput] = useState('');
  const [bfMetaInput, setBfMetaInput] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const carregarDados = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setEmail(user.email || '');

    const [{ data: pData }, { data: mData, error: mErr }] = await Promise.all([
      supabase
        .from('perfil_saude')
        .select('usuario_id, altura_cm, peso_meta_kg, bf_meta_pct')
        .eq('usuario_id', user.id)
        .maybeSingle(),
      supabase
        .from('medicoes_corporais')
        .select('id, peso_kg, gordura_pct, registrado_em')
        .eq('usuario_id', user.id)
        .order('registrado_em', { ascending: true })
        .limit(60),
    ]);

    if (mErr) {
      Alert.alert('Erro ao carregar medições', mErr.message);
    }

    const perfilAtual = (pData as PerfilSaude) || null;
    setPerfil(perfilAtual);
    setAlturaInput(perfilAtual?.altura_cm ? String(perfilAtual.altura_cm) : '');
    setPesoMetaInput(perfilAtual?.peso_meta_kg ? String(perfilAtual.peso_meta_kg) : '');
    setBfMetaInput(perfilAtual?.bf_meta_pct ? String(perfilAtual.bf_meta_pct) : '');

    setMedicoes((mData as Medicao[]) || []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const parseNum = (val: string) => {
    const clean = val.trim().replace(',', '.');
    if (!clean) return null;
    const n = Number(clean);
    return Number.isNaN(n) ? null : n;
  };

  async function handleSalvarMedicao() {
    const peso = parseNum(pesoInput);
    const bf = parseNum(bfInput);

    if (!peso || peso <= 0) {
      Alert.alert('Atenção', 'Informe um peso válido em kg.');
      return;
    }

    setSavingMedicao(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSavingMedicao(false);
      return;
    }

    const { error } = await supabase.from('medicoes_corporais').insert({
      usuario_id: user.id,
      peso_kg: peso,
      gordura_pct: bf,
    });

    setSavingMedicao(false);

    if (error) {
      Alert.alert('Erro ao salvar medição', error.message);
      return;
    }

    setPesoInput('');
    setBfInput('');
    setMedicaoOpen(false);
    carregarDados();
  }

  async function handleSalvarMetas() {
    setSavingMeta(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSavingMeta(false);
      return;
    }

    const { error } = await supabase.from('perfil_saude').upsert({
      usuario_id: user.id,
      altura_cm: parseNum(alturaInput),
      peso_meta_kg: parseNum(pesoMetaInput),
      bf_meta_pct: parseNum(bfMetaInput),
      atualizado_em: new Date().toISOString(),
    });

    setSavingMeta(false);

    if (error) {
      Alert.alert('Erro ao salvar metas', error.message);
      return;
    }

    setMetaOpen(false);
    carregarDados();
  }

  function confirmarExcluirMedicao(med: Medicao) {
    const dataFmt = new Date(med.registrado_em).toLocaleDateString('pt-BR');
    Alert.alert(
      'Excluir medição?',
      `Remover registro de ${dataFmt} (${med.peso_kg} kg)?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('medicoes_corporais')
              .delete()
              .eq('id', med.id);

            if (error) {
              Alert.alert('Erro ao excluir', error.message);
              return;
            }
            setMedicoes((prev) => prev.filter((item) => item.id !== med.id));
          },
        },
      ]
    );
  }

  function confirmarLogout() {
    Alert.alert('Sair da conta?', 'Você precisará fazer login novamente.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
        },
      },
    ]);
  }

  // Métricas derivadas
  const ultimaMedicao = medicoes.length > 0 ? medicoes[medicoes.length - 1] : null;
  const pesoAtual = ultimaMedicao?.peso_kg ?? null;
  const bfAtual = ultimaMedicao?.gordura_pct ?? null;

  const imc =
    pesoAtual && perfil?.altura_cm && perfil.altura_cm > 0
      ? pesoAtual / Math.pow(perfil.altura_cm / 100, 2)
      : null;

  const diferencaMeta =
    pesoAtual !== null && perfil?.peso_meta_kg !== null && perfil?.peso_meta_kg !== undefined
      ? pesoAtual - perfil.peso_meta_kg
      : null;

  // Dados para o gráfico
  const pontosGrafico = medicoes
    .filter((m) => (metricaGrafico === 'peso' ? m.peso_kg !== null : m.gordura_pct !== null))
    .map((m) => ({
      valor: metricaGrafico === 'peso' ? Number(m.peso_kg) : Number(m.gordura_pct),
      data: new Date(m.registrado_em).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      }),
    }));

  const metaValor =
    metricaGrafico === 'peso'
      ? perfil?.peso_meta_kg ?? null
      : perfil?.bf_meta_pct ?? null;

  const renderGrafico = () => {
    if (pontosGrafico.length === 0) {
      return (
        <View style={styles.chartEmpty}>
          <Ionicons name="analytics-outline" size={32} color={colors.textMuted} />
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>
            {metricaGrafico === 'peso'
              ? 'Adicione medições de peso para ver sua curva de evolução.'
              : 'Adicione medições com % de gordura para ver o gráfico.'}
          </Text>
        </View>
      );
    }

    const width = Dimensions.get('window').width - 72;
    const height = 180;
    const padLeft = 40;
    const padRight = 16;
    const padTop = 20;
    const padBottom = 28;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const valores = pontosGrafico.map((p) => p.valor);
    if (metaValor !== null) valores.push(metaValor);

    let minVal = Math.min(...valores);
    let maxVal = Math.max(...valores);
    if (minVal === maxVal) {
      minVal -= 1;
      maxVal += 1;
    } else {
      const margem = (maxVal - minVal) * 0.15;
      minVal -= margem;
      maxVal += margem;
    }

    const getX = (idx: number) =>
      pontosGrafico.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (pontosGrafico.length - 1)) * chartW;

    const getY = (val: number) =>
      padTop + chartH - ((val - minVal) / (maxVal - minVal)) * chartH;

    const pathD = pontosGrafico
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(p.valor)}`)
      .join(' ');

    const metaY = metaValor !== null ? getY(metaValor) : null;

    return (
      <Svg width={width} height={height}>
        {/* Linhas guia horizontais */}
        {[minVal, (minVal + maxVal) / 2, maxVal].map((v, i) => {
          const y = getY(v);
          return (
            <React.Fragment key={i}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={colors.cardBorder}
                strokeWidth={1}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 4}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="end"
              >
                {v.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Linha da meta */}
        {metaY !== null && (
          <Line
            x1={padLeft}
            y1={metaY}
            x2={width - padRight}
            y2={metaY}
            stroke={colors.textMuted}
            strokeWidth={1.5}
            strokeDasharray="5,5"
          />
        )}

        {/* Curva de evolução */}
        {pontosGrafico.length > 1 && (
          <Path
            d={pathD}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Pontos */}
        {pontosGrafico.map((p, i) => (
          <React.Fragment key={i}>
            <Circle
              cx={getX(i)}
              cy={getY(p.valor)}
              r={4}
              fill={colors.primary}
            />
            {(i === 0 || i === pontosGrafico.length - 1 || pontosGrafico.length <= 5) && (
              <SvgText
                x={getX(i)}
                y={height - 8}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {p.data}
              </SvgText>
            )}
          </React.Fragment>
        ))}
      </Svg>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarDados();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Cabeçalho */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Perfil & Evolução
            </Text>
            {email ? (
              <Text style={[styles.subEmail, { color: colors.textMuted }]}>
                {email}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.smallButton, { backgroundColor: colors.primary }]}
            onPress={() => setMedicaoOpen(true)}
          >
            <Text style={[styles.smallButtonText, { color: colors.primaryText }]}>
              + Medição
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cards de resumo */}
        <View style={styles.statsGrid}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              PESO ATUAL
            </Text>
            <Text style={[styles.statValue, { color: colors.primary }]}>
              {pesoAtual !== null ? `${pesoAtual} kg` : '—'}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              META
            </Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {perfil?.peso_meta_kg ? `${perfil.peso_meta_kg} kg` : '—'}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              % GORDURA
            </Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {bfAtual !== null ? `${bfAtual}%` : '—'}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              IMC
            </Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {imc !== null ? imc.toFixed(1) : '—'}
            </Text>
          </View>
        </View>

        {diferencaMeta !== null && (
          <Text style={[styles.metaHint, { color: colors.textMuted }]}>
            {Math.abs(diferencaMeta) < 0.1
              ? 'Você atingiu sua meta de peso!'
              : diferencaMeta > 0
              ? `Faltam ${diferencaMeta.toFixed(1)} kg para atingir sua meta.`
              : `Você está ${Math.abs(diferencaMeta).toFixed(1)} kg abaixo da sua meta.`}
          </Text>
        )}

        {/* Gráfico de evolução */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          <View style={styles.chartHeader}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Curva de Evolução
            </Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleChip,
                  {
                    backgroundColor:
                      metricaGrafico === 'peso' ? colors.primary : colors.inputBg,
                  },
                ]}
                onPress={() => setMetricaGrafico('peso')}
              >
                <Text
                  style={[
                    styles.toggleChipText,
                    {
                      color:
                        metricaGrafico === 'peso'
                          ? colors.primaryText
                          : colors.text,
                    },
                  ]}
                >
                  Peso
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.toggleChip,
                  {
                    backgroundColor:
                      metricaGrafico === 'bf' ? colors.primary : colors.inputBg,
                  },
                ]}
                onPress={() => setMetricaGrafico('bf')}
              >
                <Text
                  style={[
                    styles.toggleChipText,
                    {
                      color:
                        metricaGrafico === 'bf'
                          ? colors.primaryText
                          : colors.text,
                    },
                  ]}
                >
                  % Gord.
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ alignItems: 'center', marginTop: 8 }}>
            {renderGrafico()}
          </View>
          {metaValor !== null && pontosGrafico.length > 0 && (
            <Text style={[styles.legendText, { color: colors.textMuted }]}>
              — Linha tracejada: meta ({metaValor}
              {metricaGrafico === 'peso' ? ' kg' : '%'})
            </Text>
          )}
        </View>

        {/* Card de Altura e Metas */}
        <TouchableOpacity
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
          onPress={() => setMetaOpen(true)}
        >
          <View style={styles.cardRowBetween}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Altura & Metas
              </Text>
              <Text style={[styles.cardSub, { color: colors.textMuted, marginTop: 4 }]}>
                Altura: {perfil?.altura_cm ? `${perfil.altura_cm} cm` : 'Não definida'} •
                Meta: {perfil?.peso_meta_kg ? `${perfil.peso_meta_kg} kg` : '—'} •
                BF Meta: {perfil?.bf_meta_pct ? `${perfil.bf_meta_pct}%` : '—'}
              </Text>
            </View>
            <Ionicons name="create-outline" size={20} color={colors.primary} />
          </View>
        </TouchableOpacity>

        {/* Histórico de medições */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 6 }]}>
            Medições Recentes
          </Text>
          {medicoes.length === 0 ? (
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Nenhuma medição registrada ainda.
            </Text>
          ) : (
            [...medicoes]
              .reverse()
              .slice(0, 10)
              .map((m, idx) => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.medRow,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.cardBorder,
                    },
                  ]}
                  onLongPress={() => confirmarExcluirMedicao(m)}
                  delayLongPress={400}
                >
                  <Text style={[styles.medDate, { color: colors.textMuted }]}>
                    {new Date(m.registrado_em).toLocaleDateString('pt-BR')}
                  </Text>
                  <Text style={[styles.medValues, { color: colors.text }]}>
                    {m.peso_kg} kg
                    {m.gordura_pct !== null ? `  •  ${m.gordura_pct}% BF` : ''}
                  </Text>
                </TouchableOpacity>
              ))
          )}
          {medicoes.length > 0 && (
            <Text style={[styles.hintDelete, { color: colors.textMuted }]}>
              Segure em uma medição para excluir.
            </Text>
          )}
        </View>

        {/* Preferências e Conta */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          <TouchableOpacity style={styles.actionRow} onPress={toggleTheme}>
            <View style={styles.actionLeft}>
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={colors.primary}
              />
              <Text style={[styles.actionText, { color: colors.text }]}>
                Tema: {isDark ? 'Escuro' : 'Claro'}
              </Text>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Trocar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionRow,
              { borderTopWidth: 1, borderTopColor: colors.cardBorder },
            ]}
            onPress={confirmarLogout}
          >
            <View style={styles.actionLeft}>
              <Ionicons name="log-out-outline" size={20} color="#ef4444" />
              <Text style={[styles.actionText, { color: '#ef4444' }]}>
                Sair da conta
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal: Nova Medição */}
      <Modal
        visible={medicaoOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMedicaoOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Registrar Medição
            </Text>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="Peso atual em kg (ex: 84.5)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={pesoInput}
              onChangeText={setPesoInput}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="% de gordura opcional (ex: 15.2)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={bfInput}
              onChangeText={setBfInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnOutline, { borderColor: colors.cardBorder }]}
                onPress={() => setMedicaoOpen(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnPrimary, { backgroundColor: colors.primary }]}
                onPress={handleSalvarMedicao}
                disabled={savingMedicao}
              >
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>
                  {savingMedicao ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Altura & Metas */}
      <Modal
        visible={metaOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMetaOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Altura & Metas
            </Text>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="Altura em cm (ex: 178)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={alturaInput}
              onChangeText={setAlturaInput}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="Peso meta em kg (ex: 80)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={pesoMetaInput}
              onChangeText={setPesoMetaInput}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="% de gordura meta opcional (ex: 12)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={bfMetaInput}
              onChangeText={setBfMetaInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnOutline, { borderColor: colors.cardBorder }]}
                onPress={() => setMetaOpen(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnPrimary, { backgroundColor: colors.primary }]}
                onPress={handleSalvarMetas}
                disabled={savingMeta}
              >
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>
                  {savingMeta ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20, gap: 14, paddingBottom: 32 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  subEmail: { fontSize: 12, marginTop: 2 },
  smallButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  smallButtonText: { fontSize: 13, fontWeight: '700' },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.4%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  statValue: { fontSize: 20, fontWeight: '800' },
  metaHint: { fontSize: 13, textAlign: 'center', marginTop: -4 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  cardSub: { fontSize: 13 },
  cardRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleRow: { flexDirection: 'row', gap: 6 },
  toggleChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  toggleChipText: { fontSize: 12, fontWeight: '700' },
  chartEmpty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptySub: { fontSize: 13, textAlign: 'center' },
  legendText: { fontSize: 11, textAlign: 'center', marginTop: 4 },
  medRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  medDate: { fontSize: 13 },
  medValues: { fontSize: 14, fontWeight: '700' },
  hintDelete: { fontSize: 11, marginTop: 6, fontStyle: 'italic' },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionText: { fontSize: 15, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 22,
    gap: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
  },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  modalBtnOutline: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalBtnPrimary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

type Tab = 'hoje' | 'modelos' | 'cardio';

export default function MainTabs() {
  const { mode, colors, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>('hoje');

  const renderHoje = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>Treino de Hoje</Text>
        <Text style={[styles.cardTitle, { color: colors.text }]}>A - Peito, Ombros e Tríceps</Text>

        <View style={[styles.progressCircle, { borderColor: colors.primary }]}>
          <Text style={[styles.progressNumber, { color: colors.text }]}>0/5</Text>
          <Text style={[styles.progressLabel, { color: colors.textMuted }]}>exercícios</Text>
        </View>

        <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
          <Ionicons name="play" size={18} color={colors.primaryText} />
          <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
            Iniciar Treino
          </Text>
        </TouchableOpacity>
      </View>

      {[
        { nome: 'Supino Reto com Barra', meta: '4 séries × 8-12 reps', carga: '60 kg' },
        { nome: 'Supino Inclinado com Halteres', meta: '3 séries × 10 reps', carga: '22 kg' },
        { nome: 'Desenvolvimento com Halteres', meta: '3 séries × 12 reps', carga: '18 kg' },
      ].map((ex, i) => (
        <View
          key={i}
          style={[styles.exerciseRow, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
        >
          <View>
            <Text style={[styles.exerciseName, { color: colors.text }]}>{ex.nome}</Text>
            <Text style={[styles.exerciseMeta, { color: colors.textMuted }]}>{ex.meta}</Text>
          </View>
          <Text style={[styles.exerciseLoad, { color: colors.primary }]}>{ex.carga}</Text>
        </View>
      ))}
    </ScrollView>
  );

  const renderModelos = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Modelos de Treino</Text>
        <TouchableOpacity style={[styles.smallButton, { backgroundColor: colors.primary }]}>
          <Text style={[styles.smallButtonText, { color: colors.primaryText }]}>+ Novo</Text>
        </TouchableOpacity>
      </View>

      {[
        { titulo: 'A - Peito, Ombros e Tríceps', desc: 'Foco em empurrar • 5 exercícios' },
        { titulo: 'B - Costas e Bíceps', desc: 'Foco em puxadas e remadas • 5 exercícios' },
        { titulo: 'C - Pernas Completas', desc: 'Quadríceps, posterior e panturrilha • 6 exercícios' },
      ].map((m, i) => (
        <View
          key={i}
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>{m.titulo}</Text>
          <Text style={[styles.cardSubtitle, { color: colors.textMuted, marginTop: 4 }]}>
            {m.desc}
          </Text>
          <TouchableOpacity
            style={[styles.inlineButton, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="play" size={14} color={colors.primaryText} />
            <Text style={[styles.inlineButtonText, { color: colors.primaryText }]}>Iniciar</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );

  const renderCardio = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Cardio & Aeróbico</Text>
        <TouchableOpacity style={[styles.smallButton, { backgroundColor: colors.primary }]}>
          <Text style={[styles.smallButtonText, { color: colors.primaryText }]}>+ Sessão</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>Meta Semanal</Text>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 26, marginTop: 4 }]}>
          45 / 120 <Text style={{ fontSize: 16, color: colors.textMuted }}>min</Text>
        </Text>
        <View style={[styles.progressBarBg, { backgroundColor: colors.inputBg }]}>
          <View style={[styles.progressBarFill, { backgroundColor: colors.primary, width: '37%' }]} />
        </View>
      </View>

      <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
        <Ionicons name="heart" size={18} color={colors.primaryText} />
        <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
          Registrar Sessão de Cardio
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Cabeçalho */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.brand, { color: colors.text }]}>
            SKADI <Text style={{ color: colors.primary }}>FIT</Text>
          </Text>
          <Text style={[styles.date, { color: colors.textMuted }]}>Quarta-feira, 16 Dez</Text>
        </View>
        <TouchableOpacity
          onPress={toggleTheme}
          style={[styles.themeToggle, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
        >
          <Ionicons
            name={mode === 'dark' ? 'sunny' : 'moon'}
            size={20}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Conteúdo da aba ativa */}
      <View style={{ flex: 1 }}>
        {activeTab === 'hoje' && renderHoje()}
        {activeTab === 'modelos' && renderModelos()}
        {activeTab === 'cardio' && renderCardio()}
      </View>

      {/* Barra de abas inferior */}
      <View style={[styles.tabBar, { backgroundColor: colors.tabBar, borderTopColor: colors.cardBorder }]}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('hoje')}>
          <Ionicons
            name="calendar-outline"
            size={22}
            color={activeTab === 'hoje' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'hoje' ? colors.primary : colors.textMuted },
            ]}
          >
            Hoje
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('modelos')}>
          <Ionicons
            name="barbell-outline"
            size={22}
            color={activeTab === 'modelos' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'modelos' ? colors.primary : colors.textMuted },
            ]}
          >
            Modelos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('cardio')}>
          <Ionicons
            name="heart-outline"
            size={22}
            color={activeTab === 'cardio' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'cardio' ? colors.primary : colors.textMuted },
            ]}
          >
            Cardio
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  brand: { fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  date: { fontSize: 13, marginTop: 2 },
  themeToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 20, gap: 14 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  cardSubtitle: { fontSize: 13 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginTop: 2 },
  progressCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 6,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  progressNumber: { fontSize: 28, fontWeight: '800' },
  progressLabel: { fontSize: 12 },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButtonText: { fontSize: 15, fontWeight: '700' },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
  },
  exerciseName: { fontSize: 15, fontWeight: '600' },
  exerciseMeta: { fontSize: 12, marginTop: 3 },
  exerciseLoad: { fontSize: 15, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  smallButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  smallButtonText: { fontSize: 13, fontWeight: '700' },
  inlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 12,
  },
  inlineButtonText: { fontSize: 13, fontWeight: '700' },
  progressBarBg: { height: 8, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 10,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { fontSize: 12, fontWeight: '600' },
});
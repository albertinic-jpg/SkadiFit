import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import HojeTab from './HojeTab';
import ModelosTab from './ModelosTab';
import CardioTab from './CardioTab';
import HistoricoTab from './HistoricoTab';
import PerfilTab from './PerfilTab';
import ConfiguracoesModal from './ConfiguracoesModal';

type TabKey = 'hoje' | 'modelos' | 'cardio' | 'historico' | 'perfil';

export default function Maintabs() {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('hoje');
  const [configOpen, setConfigOpen] = useState(false);

  const hojeFormatado = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        {
          backgroundColor: colors.background,
          paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        },
      ]}
    >
      {/* Cabeçalho */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.cardBorder, backgroundColor: colors.background },
        ]}
      >
        <View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>
            SKADI <Text style={{ color: colors.primary }}>FIT</Text>
          </Text>
          <Text style={[styles.dateSubtitle, { color: colors.textMuted }]}>
            {hojeFormatado.charAt(0).toUpperCase() + hojeFormatado.slice(1)}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.settingsBtn,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
          onPress={() => setConfigOpen(true)}
        >
          <Ionicons
            name="settings-outline"
            size={20}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Conteúdo da Aba Ativa */}
      <View style={styles.content}>
        {activeTab === 'hoje' && <HojeTab />}
        {activeTab === 'modelos' && <ModelosTab />}
        {activeTab === 'cardio' && <CardioTab />}
        {activeTab === 'historico' && <HistoricoTab />}
        {activeTab === 'perfil' && <PerfilTab />}
      </View>

      {/* Barra de Navegação Inferior */}
      <View
        style={[
          styles.tabBar,
          { backgroundColor: colors.card, borderTopColor: colors.cardBorder },
        ]}
      >
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('hoje')}
        >
          <Ionicons
            name={activeTab === 'hoje' ? 'today' : 'today-outline'}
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

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('modelos')}
        >
          <Ionicons
            name={activeTab === 'modelos' ? 'barbell' : 'barbell-outline'}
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

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('cardio')}
        >
          <Ionicons
            name={activeTab === 'cardio' ? 'flame' : 'flame-outline'}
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

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('historico')}
        >
          <Ionicons
            name={activeTab === 'historico' ? 'time' : 'time-outline'}
            size={22}
            color={activeTab === 'historico' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'historico' ? colors.primary : colors.textMuted },
            ]}
          >
            Histórico
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('perfil')}
        >
          <Ionicons
            name={activeTab === 'perfil' ? 'person' : 'person-outline'}
            size={22}
            color={activeTab === 'perfil' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'perfil' ? colors.primary : colors.textMuted },
            ]}
          >
            Perfil
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modal de Configurações */}
      <ConfiguracoesModal
        visible={configOpen}
        onClose={() => setConfigOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 1,
  },
  dateSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    borderTopWidth: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 56,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
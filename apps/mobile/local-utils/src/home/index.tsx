import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { tools, type ToolId, type RootStack } from '../tools';

interface ToolIconProps {
  id: ToolId;
}

function ToolIcon({ id }: ToolIconProps) {
  if (id === 'floor-area') {
    return (
      <View style={[styles.icon, styles.area]}>
        <View style={styles.areaBox}>
          <View style={styles.areaMark} />
        </View>
      </View>
    );
  }
  if (id === 'sign') {
    return (
      <View style={[styles.icon, styles.sign]}>
        <View style={styles.pen} />
      </View>
    );
  }
  if (id === 'sz-map') {
    return (
      <View style={[styles.icon, styles.mapIcon]}>
        <View style={styles.mapFold} />
      </View>
    );
  }
  return (
    <View style={[styles.icon, styles.net]}>
      <View style={styles.dot} />
      <View style={styles.link} />
      <View style={styles.dots}>
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>
    </View>
  );
}

export default function Home({ navigation }: NativeStackScreenProps<RootStack, 'Home'>) {
  return (
    <View style={styles.page}>
      {tools.map((tool) => (
        <Pressable key={tool.id} style={styles.card} onPress={() => navigation.navigate(tool.id)}>
          <View style={styles.title}>
            <ToolIcon id={tool.id} />
            <Text style={styles.name}>{tool.name}</Text>
          </View>
          <Text style={styles.summary}>{tool.summary}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, gap: 12, backgroundColor: '#f5f6f8' },
  card: { padding: 16, borderRadius: 8, backgroundColor: '#fff', gap: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  area: { backgroundColor: '#eff4ff' },
  areaBox: {
    width: 18,
    height: 18,
    borderWidth: 1.8,
    borderColor: '#175cd3',
    borderRadius: 3,
    justifyContent: 'flex-end',
  },
  areaMark: { width: 10, height: 1.8, margin: 3, backgroundColor: '#175cd3' },
  sign: { backgroundColor: '#ecfdf3' },
  mapIcon: { backgroundColor: '#eef4ff' },
  mapFold: { width: 16, height: 12, borderWidth: 1.6, borderColor: '#175cd3', borderRadius: 2 },
  pen: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#067647',
    transform: [{ rotate: '-40deg' }],
  },
  net: { flexDirection: 'row', gap: 3, backgroundColor: '#fff7ed' },
  dots: { gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#c2410c' },
  link: { width: 8, height: 1.8, marginTop: 10, backgroundColor: '#c2410c' },
  name: { fontSize: 16, fontWeight: '600' },
  summary: { color: '#666' },
});

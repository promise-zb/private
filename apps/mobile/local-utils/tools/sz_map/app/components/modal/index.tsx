import type { ReactNode } from 'react';
import { Modal as NativeModal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

interface ModalProps {
  contentText: ReactNode;
  title: ReactNode;
  successFn?: () => void;
  cancelFn?: () => void;
  confirmText?: string;
  cancelText?: string;
}

export default function Modal({
  contentText,
  successFn,
  cancelFn,
  title,
  cancelText = '取消',
  confirmText = '确定',
}: ModalProps) {
  const screen = useWindowDimensions();

  return (
    <NativeModal transparent animationType="fade" visible onRequestClose={cancelFn}>
      <View style={styles.mask}>
        <View style={[styles.card, { width: Math.min(420, screen.width - 48) }]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{contentText}</Text>
          <View style={styles.footer}>
            <Pressable style={styles.btn} onPress={cancelFn}>
              <Text>{cancelText}</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.primary]} onPress={successFn}>
              <Text style={styles.primaryText}>{confirmText}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </NativeModal>
  );
}

const styles = StyleSheet.create({
  mask: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    marginTop: 12,
    color: '#333',
    lineHeight: 22,
  },
  footer: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  btn: {
    minWidth: 72,
    height: 32,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d9d9d9',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    borderColor: '#1677ff',
    backgroundColor: '#1677ff',
  },
  primaryText: {
    color: '#fff',
  },
});

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { v4 as uuidv4 } from 'uuid';
import { GroceryList } from '../types';
import { loadLists, saveLists } from '../storage/listStorage';
import EmptyState from '../components/EmptyState';

interface ListsScreenProps {
  navigation: {
    navigate: (screen: string, params: { listId: string }) => void;
  };
}

export default function ListsScreen({ navigation }: ListsScreenProps) {
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [renameListId, setRenameListId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadLists().then(setLists);
    }, [])
  );

  const addList = async () => {
    const name = newListName.trim();
    if (!name) return;
    const newList: GroceryList = {
      id: uuidv4(),
      name,
      createdAt: new Date().toISOString(),
      items: [],
    };
    const updated = [newList, ...lists];
    setLists(updated);
    await saveLists(updated);
    setNewListName('');
    setShowAddModal(false);
  };

  const deleteList = (id: string) => {
    Alert.alert('Delete List', 'Are you sure you want to delete this list?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const updated = lists.filter((l) => l.id !== id);
          setLists(updated);
          await saveLists(updated);
        },
      },
    ]);
  };

  const cloneList = async (list: GroceryList) => {
    const cloned: GroceryList = {
      id: uuidv4(),
      name: `${list.name} (Copy)`,
      createdAt: new Date().toISOString(),
      items: list.items.map((item) => ({
        ...item,
        id: uuidv4(),
        completed: false,
      })),
    };
    const updated = [cloned, ...lists];
    setLists(updated);
    await saveLists(updated);
  };

  const startRename = (list: GroceryList) => {
    setRenameListId(list.id);
    setRenameText(list.name);
  };

  const confirmRename = async () => {
    const name = renameText.trim();
    if (!name || !renameListId) {
      setRenameListId(null);
      return;
    }
    const updated = lists.map((l) =>
      l.id === renameListId ? { ...l, name } : l
    );
    setLists(updated);
    await saveLists(updated);
    setRenameListId(null);
    setRenameText('');
  };

  const getListSummary = (list: GroceryList) => {
    const total = list.items.length;
    const done = list.items.filter((i) => i.completed).length;
    if (total === 0) return 'No items';
    return `${done}/${total} completed`;
  };

  const renderListItem = ({ item }: { item: GroceryList }) => (
    <TouchableOpacity
      style={styles.listCard}
      onPress={() => navigation.navigate('ListDetail', { listId: item.id })}
      activeOpacity={0.7}
    >
      <View style={styles.listCardContent}>
        <View style={styles.listInfo}>
          <Text style={styles.listName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.listSummary}>{getListSummary(item)}</Text>
        </View>
        <View style={styles.listActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => startRename(item)}
          >
            <Text style={styles.actionIcon}>✏️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => cloneList(item)}
          >
            <Text style={styles.actionIcon}>📋</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => deleteList(item.id)}
          >
            <Text style={styles.actionIcon}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>
      {/* Progress bar */}
      {item.items.length > 0 && (
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${
                  (item.items.filter((i) => i.completed).length /
                    item.items.length) *
                  100
                }%`,
              },
            ]}
          />
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Grocery Lists</Text>
        <Text style={styles.headerSubtitle}>
          {lists.length} {lists.length === 1 ? 'list' : 'lists'}
        </Text>
      </View>

      {/* List */}
      {lists.length === 0 ? (
        <EmptyState
          icon="🛒"
          title="No Lists Yet"
          subtitle="Tap the + button below to create your first grocery list"
        />
      ) : (
        <FlatList
          data={lists}
          keyExtractor={(item) => item.id}
          renderItem={renderListItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Add List Modal */}
      <Modal visible={showAddModal} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowAddModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable style={styles.modalContent}>
              <Text style={styles.modalTitle}>New List</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="List name (e.g., Weekly Groceries)"
                placeholderTextColor="#aaa"
                value={newListName}
                onChangeText={setNewListName}
                autoFocus
                onSubmitEditing={addList}
                returnKeyType="done"
              />
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => {
                    setShowAddModal(false);
                    setNewListName('');
                  }}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.addBtn]}
                  onPress={addList}
                >
                  <Text style={styles.addBtnText}>Create</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      {/* Rename Modal */}
      <Modal visible={renameListId !== null} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setRenameListId(null)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable style={styles.modalContent}>
              <Text style={styles.modalTitle}>Rename List</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="New name"
                placeholderTextColor="#aaa"
                value={renameText}
                onChangeText={setRenameText}
                autoFocus
                onSubmitEditing={confirmRename}
                returnKeyType="done"
              />
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => setRenameListId(null)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.addBtn]}
                  onPress={confirmRename}
                >
                  <Text style={styles.addBtnText}>Rename</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  header: {
    backgroundColor: '#4CAF50',
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  listCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  listCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listInfo: {
    flex: 1,
  },
  listName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  listSummary: {
    fontSize: 13,
    color: '#888',
  },
  listActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionBtn: {
    padding: 8,
  },
  actionIcon: {
    fontSize: 18,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: '#e8e8e8',
    borderRadius: 2,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 32,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: {
    fontSize: 28,
    color: '#fff',
    lineHeight: 30,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#f9f9f9',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#f0f0f0',
  },
  cancelBtnText: {
    color: '#666',
    fontWeight: '600',
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: '#4CAF50',
  },
  addBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
});

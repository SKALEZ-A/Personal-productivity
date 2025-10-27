import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  FileText,
  Edit,
  Trash2,
  Link,
  Tag,
  Calendar,
  Filter,
  Grid,
  List,
  BookOpen,
  Lightbulb,
  CheckSquare,
  MessageSquare
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const NotesPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [notes, setNotes] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingNote, setEditingNote] = useState<any>(null);

  const noteTypes = [
    { id: 'all', label: 'All Notes', icon: FileText },
    { id: 'note', label: 'Notes', icon: FileText },
    { id: 'idea', label: 'Ideas', icon: Lightbulb },
    { id: 'meeting', label: 'Meetings', icon: MessageSquare },
    { id: 'task', label: 'Tasks', icon: CheckSquare },
    { id: 'journal', label: 'Journal', icon: BookOpen }
  ];

  useEffect(() => {
    setNotes(appData.notes);
  }, [appData.notes]);

  const filteredNotes = notes.filter(note => {
    const matchesSearch = !searchQuery ||
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = selectedType === 'all' || note.type === selectedType;

    const matchesTags = selectedTags.length === 0 ||
      selectedTags.some(tag => note.tags.includes(tag));

    return matchesSearch && matchesType && matchesTags;
  });

  const handleCreateNote = async () => {
    const newNote = {
      title: 'New Note',
      content: '',
      type: 'note'
    };

    try {
      await window.electronAPI.note.create(newNote);
      setShowAddForm(false);
      loadAppData();
    } catch (error) {
      console.error('Failed to create note:', error);
    }
  };

  const handleUpdateNote = async (noteId: string, content: string) => {
    try {
      await window.electronAPI.note.update(noteId, content);
      loadAppData();
    } catch (error) {
      console.error('Failed to update note:', error);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (window.confirm('Are you sure you want to delete this note?')) {
      try {
        await window.electronAPI.note.delete(noteId);
        loadAppData();
      } catch (error) {
        console.error('Failed to delete note:', error);
      }
    }
  };

  const getTypeIcon = (type: string) => {
    const typeConfig = noteTypes.find(t => t.id === type);
    if (typeConfig) {
      const Icon = typeConfig.icon;
      return <Icon size={16} />;
    }
    return <FileText size={16} />;
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      note: 'type-note',
      idea: 'type-idea',
      meeting: 'type-meeting',
      task: 'type-task',
      journal: 'type-journal'
    };
    return colors[type] || 'type-note';
  };

  const availableTags = Array.from(
    new Set(notes.flatMap(note => note.tags))
  ).sort();

  return (
    <div className="page notes-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Notes</h1>
          <p className="page-subtitle">
            Capture ideas, meeting notes, and important information with rich formatting.
          </p>
        </div>
        <div className="page-actions">
          <div className="view-toggle">
            <button
              className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <Grid size={16} />
            </button>
            <button
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={16} />
            </button>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowAddForm(true)}
          >
            <Plus size={16} />
            New Note
          </button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="content-card notes-filters">
        <div className="filters-row">
          <div className="search-input">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="type-filter">
            {noteTypes.map((type) => {
              const Icon = type.icon;
              return (
                <button
                  key={type.id}
                  className={`filter-btn ${selectedType === type.id ? 'active' : ''}`}
                  onClick={() => setSelectedType(type.id)}
                >
                  <Icon size={14} />
                  <span>{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {availableTags.length > 0 && (
          <div className="tags-filter">
            <div className="tags-list">
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  className={`tag-filter ${selectedTags.includes(tag) ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedTags(prev =>
                      prev.includes(tag)
                        ? prev.filter(t => t !== tag)
                        : [...prev, tag]
                    );
                  }}
                >
                  <Tag size={12} />
                  <span>{tag}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Notes Display */}
      {viewMode === 'grid' ? (
        <div className="notes-grid">
          {filteredNotes.length > 0 ? (
            filteredNotes.map((note: any) => (
              <div key={note.id} className="note-card">
                <div className="note-header">
                  <div className={`note-type ${getTypeColor(note.type)}`}>
                    {getTypeIcon(note.type)}
                    <span>{note.type}</span>
                  </div>
                  <div className="note-actions">
                    <button className="note-action-btn">
                      <Edit size={14} />
                    </button>
                    <button
                      className="note-action-btn delete"
                      onClick={() => handleDeleteNote(note.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="note-content">
                  <h3 className="note-title">{note.title}</h3>
                  <p className="note-preview">
                    {note.content.substring(0, 150)}
                    {note.content.length > 150 && '...'}
                  </p>
                </div>

                <div className="note-footer">
                  <div className="note-meta">
                    <Calendar size={12} />
                    <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
                  </div>

                  {note.tags.length > 0 && (
                    <div className="note-tags">
                      {note.tags.slice(0, 3).map((tag: string) => (
                        <span key={tag} className="note-tag">{tag}</span>
                      ))}
                      {note.tags.length > 3 && (
                        <span className="note-tag more">+{note.tags.length - 3}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <FileText className="empty-state-icon" />
              <div className="empty-state-title">No notes found</div>
              <div className="empty-state-description">
                {searchQuery || selectedType !== 'all' || selectedTags.length > 0
                  ? 'Try adjusting your search or filters.'
                  : 'Create your first note to start capturing ideas and information.'
                }
              </div>
              <button
                className="empty-state-action"
                onClick={() => setShowAddForm(true)}
              >
                <Plus size={16} />
                Create Note
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="notes-list">
          {filteredNotes.length > 0 ? (
            filteredNotes.map((note: any) => (
              <div key={note.id} className="note-list-item">
                <div className="note-list-main">
                  <div className="note-type-indicator">
                    {getTypeIcon(note.type)}
                  </div>

                  <div className="note-list-content">
                    <div className="note-list-header">
                      <h3 className="note-title">{note.title}</h3>
                      <div className="note-meta">
                        <span className={`note-type-label ${getTypeColor(note.type)}`}>
                          {note.type}
                        </span>
                        <span>•</span>
                        <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <p className="note-preview">
                      {note.content.substring(0, 200)}
                      {note.content.length > 200 && '...'}
                    </p>

                    {note.tags.length > 0 && (
                      <div className="note-tags">
                        {note.tags.map((tag: string) => (
                          <span key={tag} className="note-tag">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="note-list-actions">
                  <button className="note-action-btn">
                    <Edit size={14} />
                  </button>
                  <button
                    className="note-action-btn delete"
                    onClick={() => handleDeleteNote(note.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <FileText className="empty-state-icon" />
              <div className="empty-state-title">No notes found</div>
              <div className="empty-state-description">
                {searchQuery || selectedType !== 'all' || selectedTags.length > 0
                  ? 'Try adjusting your search or filters.'
                  : 'Create your first note to start capturing ideas and information.'
                }
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Note Modal */}
      {showAddForm && (
        <div className="modal-overlay" onClick={() => setShowAddForm(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create New Note</h2>
              <button className="modal-close" onClick={() => setShowAddForm(false)}>
                ×
              </button>
            </div>

            <div className="modal-body">
              <div className="note-type-selector">
                {noteTypes.filter(t => t.id !== 'all').map((type) => {
                  const Icon = type.icon;
                  return (
                    <button key={type.id} className="type-option">
                      <Icon size={20} />
                      <span>{type.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setShowAddForm(false)}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleCreateNote}>
                  Create Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

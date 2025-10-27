import React, { useState, useEffect } from 'react';
import { Search, X, FileText, CheckSquare, Target, Calendar, BookOpen } from 'lucide-react';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSearch: (query: string) => void;
}

interface SearchResult {
  id: string;
  type: 'task' | 'note' | 'goal' | 'event' | 'habit';
  title: string;
  preview: string;
  category?: string;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  onSearch
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
      // Focus search input when opened
      setTimeout(() => {
        document.getElementById('search-input')?.focus();
      }, 100);
    }
  }, [isOpen]);

  useEffect(() => {
    if (query.length > 2) {
      // Mock search results - in real app this would search actual data
      const mockResults: SearchResult[] = [
        { id: '1', type: 'task', title: 'Complete project proposal', preview: 'Draft and review the Q1 project proposal...', category: 'work' },
        { id: '2', type: 'note', title: 'Meeting notes - Team sync', preview: 'Discussed roadmap, assigned tasks, next steps...', category: 'meeting' },
        { id: '3', type: 'goal', title: 'Learn React advanced patterns', preview: 'Complete 3 advanced React tutorials this month', category: 'learning' },
        { id: '4', type: 'event', title: 'Product review meeting', preview: 'Review sprint progress and plan next sprint', category: 'work' },
        { id: '5', type: 'habit', title: 'Morning exercise', preview: '30 minutes of cardio or strength training', category: 'health' }
      ];
      setResults(mockResults.filter(result =>
        result.title.toLowerCase().includes(query.toLowerCase()) ||
        result.preview.toLowerCase().includes(query.toLowerCase())
      ));
    } else {
      setResults([]);
    }
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleResultClick(results[selectedIndex]);
      }
    }
  };

  const handleResultClick = (result: SearchResult) => {
    // Handle navigation to the selected item
    console.log('Navigate to:', result);
    onClose();
  };

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'task':
        return <CheckSquare size={16} />;
      case 'note':
        return <FileText size={16} />;
      case 'goal':
        return <Target size={16} />;
      case 'event':
        return <Calendar size={16} />;
      case 'habit':
        return <BookOpen size={16} />;
      default:
        return <FileText size={16} />;
    }
  };

  const getResultTypeColor = (type: string) => {
    switch (type) {
      case 'task':
        return 'type-task';
      case 'note':
        return 'type-note';
      case 'goal':
        return 'type-goal';
      case 'event':
        return 'type-event';
      case 'habit':
        return 'type-habit';
      default:
        return 'type-default';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="search-overlay" onClick={onClose}>
      <div className="search-modal" onClick={(e) => e.stopPropagation()}>
        <div className="search-header">
          <div className="search-input-container">
            <Search size={20} className="search-icon" />
            <input
              id="search-input"
              type="text"
              placeholder="Search tasks, notes, goals, events..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="search-input"
            />
          </div>
          <button className="search-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {results.length > 0 && (
          <div className="search-results">
            {results.map((result, index) => (
              <div
                key={result.id}
                className={`search-result-item ${index === selectedIndex ? 'selected' : ''}`}
                onClick={() => handleResultClick(result)}
              >
                <div className="result-icon">
                  {getResultIcon(result.type)}
                </div>
                <div className="result-content">
                  <div className="result-title">{result.title}</div>
                  <div className="result-preview">{result.preview}</div>
                </div>
                <div className="result-meta">
                  <span className={`result-type ${getResultTypeColor(result.type)}`}>
                    {result.type}
                  </span>
                  {result.category && (
                    <span className="result-category">{result.category}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {query.length > 0 && results.length === 0 && (
          <div className="search-empty">
            <Search size={48} className="empty-icon" />
            <p>No results found for "{query}"</p>
            <p className="empty-hint">Try different keywords or check your spelling</p>
          </div>
        )}

        {query.length === 0 && (
          <div className="search-hints">
            <div className="hint-section">
              <h4>Search Tips</h4>
              <ul>
                <li>Type at least 3 characters to start searching</li>
                <li>Search across tasks, notes, goals, events, and habits</li>
                <li>Use ↑↓ arrows to navigate, Enter to select, Esc to close</li>
              </ul>
            </div>
            <div className="hint-section">
              <h4>Recent Searches</h4>
              <div className="recent-searches">
                <button className="recent-search">project proposal</button>
                <button className="recent-search">meeting notes</button>
                <button className="recent-search">exercise goal</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

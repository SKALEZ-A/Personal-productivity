import React, { useEffect } from 'react';

interface KeyboardShortcut {
  keys: string[];
  description: string;
  action: () => void;
}

export const KeyboardShortcuts: React.FC = () => {
  useEffect(() => {
    const shortcuts: KeyboardShortcut[] = [
      {
        keys: ['Ctrl', 'K'],
        description: 'Open search',
        action: () => {
          // Trigger search overlay
          const searchEvent = new CustomEvent('openSearch');
          window.dispatchEvent(searchEvent);
        }
      },
      {
        keys: ['Ctrl', 'N'],
        description: 'Quick add',
        action: () => {
          // Trigger quick add modal
          const addEvent = new CustomEvent('openQuickAdd');
          window.dispatchEvent(addEvent);
        }
      },
      {
        keys: ['Ctrl', '/'],
        description: 'Voice assistant',
        action: () => {
          // Trigger voice assistant
          const voiceEvent = new CustomEvent('openVoiceAssistant');
          window.dispatchEvent(voiceEvent);
        }
      },
      {
        keys: ['Ctrl', 'T'],
        description: 'Start time tracking',
        action: () => {
          // Start time tracking
          const trackingEvent = new CustomEvent('startTimeTracking');
          window.dispatchEvent(trackingEvent);
        }
      },
      {
        keys: ['Ctrl', 'Shift', 'F'],
        description: 'Start focus session',
        action: () => {
          // Start focus session
          const focusEvent = new CustomEvent('startFocusSession');
          window.dispatchEvent(focusEvent);
        }
      },
      {
        keys: ['Ctrl', 'B'],
        description: 'Create backup',
        action: () => {
          // Create backup
          const backupEvent = new CustomEvent('createBackup');
          window.dispatchEvent(backupEvent);
        }
      }
    ];

    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for matching shortcuts
      for (const shortcut of shortcuts) {
        const keysPressed = [];

        if (event.ctrlKey || event.metaKey) keysPressed.push('Ctrl');
        if (event.shiftKey) keysPressed.push('Shift');
        if (event.altKey) keysPressed.push('Alt');

        // Add the main key
        if (event.key.length === 1) {
          keysPressed.push(event.key.toUpperCase());
        } else {
          keysPressed.push(event.key);
        }

        // Check if shortcut matches
        if (arraysEqual(keysPressed, shortcut.keys)) {
          event.preventDefault();
          shortcut.action();
          break;
        }
      }
    };

    // Helper function to compare arrays
    function arraysEqual(a: string[], b: string[]): boolean {
      if (a.length !== b.length) return false;
      return a.every((val, index) => val === b[index]);
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // This component doesn't render anything visible
  return null;
};

// Helper component to show shortcuts help
export const KeyboardShortcutsHelp: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose
}) => {
  const shortcuts = [
    { keys: ['Ctrl', 'K'], description: 'Open search' },
    { keys: ['Ctrl', 'N'], description: 'Quick add menu' },
    { keys: ['Ctrl', '/'], description: 'Voice assistant' },
    { keys: ['Ctrl', 'T'], description: 'Start/stop time tracking' },
    { keys: ['Ctrl', 'Shift', 'F'], description: 'Start focus session' },
    { keys: ['Ctrl', 'B'], description: 'Create backup' },
    { keys: ['Esc'], description: 'Close modals/overlays' },
    { keys: ['↑', '↓'], description: 'Navigate search results' },
    { keys: ['Enter'], description: 'Select search result' }
  ];

  if (!isOpen) return null;

  return (
    <div className="shortcuts-help-overlay" onClick={onClose}>
      <div className="shortcuts-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="shortcuts-help-header">
          <h2>Keyboard Shortcuts</h2>
          <button onClick={onClose}>×</button>
        </div>

        <div className="shortcuts-help-content">
          <div className="shortcuts-list">
            {shortcuts.map((shortcut, index) => (
              <div key={index} className="shortcut-item">
                <div className="shortcut-keys">
                  {shortcut.keys.map((key, keyIndex) => (
                    <React.Fragment key={keyIndex}>
                      <kbd>{key}</kbd>
                      {keyIndex < shortcut.keys.length - 1 && <span>+</span>}
                    </React.Fragment>
                  ))}
                </div>
                <div className="shortcut-description">{shortcut.description}</div>
              </div>
            ))}
          </div>

          <div className="shortcuts-tip">
            <p><strong>Tip:</strong> Press <kbd>?</kbd> anytime to show this help dialog.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

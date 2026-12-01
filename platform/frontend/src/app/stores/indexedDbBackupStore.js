import { createStore } from './_storeFactory.js'

export function createIndexedDbBackupStore() {
  return createStore({
    name: 'indexedDbBackup',
    defaultValue: { busy: false, backups: null, status: '', error: '' }
  })
}

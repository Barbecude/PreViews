import json
import os
import asyncio

class LocalCollection:
    def __init__(self, filepath: str):
        self.filepath = filepath
        self.data = []
        self._load()

    def _load(self):
        if os.path.exists(self.filepath):
            try:
                with open(self.filepath, "r") as f:
                    self.data = json.load(f)
            except Exception:
                self.data = []

    def _save(self):
        with open(self.filepath, "w") as f:
            json.dump(self.data, f)

    def _matches(self, doc, query):
        for k, v in query.items():
            if doc.get(k) != v:
                return False
        return True

    def _project(self, doc, projection):
        if not projection:
            return doc
        return {k: v for k, v in doc.items() if projection.get(k) != 0 and k != "_id"}

    async def find_one(self, query: dict, projection: dict = None):
        for doc in self.data:
            if self._matches(doc, query):
                return self._project(doc, projection)
        return None

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        for doc in self.data:
            if self._matches(doc, query):
                if "$set" in update:
                    doc.update(update["$set"])
                self._save()
                return
        if upsert:
            new_doc = query.copy()
            if "$set" in update:
                new_doc.update(update["$set"])
            self.data.append(new_doc)
            self._save()

    async def insert_one(self, doc: dict):
        self.data.append(doc)
        self._save()

    async def delete_many(self, query: dict):
        original_len = len(self.data)
        self.data = [doc for doc in self.data if not self._matches(doc, query)]
        if len(self.data) != original_len:
            self._save()

    def find(self, query: dict, projection: dict = None):
        results = [self._project(doc, projection) for doc in self.data if self._matches(doc, query)]
        return Cursor(results)

class Cursor:
    def __init__(self, results):
        self.results = results

    def sort(self, key, direction):
        self.results.sort(key=lambda x: x.get(key, ""), reverse=(direction < 0))
        return self

    def limit(self, n):
        self.results = self.results[:n]
        return self

    async def to_list(self, n):
        return self.results[:n]

class TinyMongo:
    def __init__(self, db_dir=".local_db"):
        os.makedirs(db_dir, exist_ok=True)
        self.user_sessions = LocalCollection(os.path.join(db_dir, "user_sessions.json"))
        self.users = LocalCollection(os.path.join(db_dir, "users.json"))
        self.channel_oauth = LocalCollection(os.path.join(db_dir, "channel_oauth.json"))
        self.channel_profiles = LocalCollection(os.path.join(db_dir, "channel_profiles.json"))
        self.analyses = LocalCollection(os.path.join(db_dir, "analyses.json"))
        self.oauth_states = LocalCollection(os.path.join(db_dir, "oauth_states.json"))
        self.waitlist = LocalCollection(os.path.join(db_dir, "waitlist.json"))

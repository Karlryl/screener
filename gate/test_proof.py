import unittest


class Proof(unittest.TestCase):
    def test_fails_on_purpose(self):
        self.assertEqual(1, 2)

"""Shared CLI errors never echo credential-bearing input arguments."""
import argparse
import sys


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError("Invalid CLI arguments; use --help")


def fail(message):
    print(f"vision: {message}", file=sys.stderr)
    return 1

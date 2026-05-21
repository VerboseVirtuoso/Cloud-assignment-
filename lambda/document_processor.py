"""
============================================================
AWS Lambda Function — Document Processor (DocuVault)
Triggered by: Amazon EventBridge (scheduled rule)
Purpose: Process pending documents in RDS, update status
============================================================
"""

import json
import logging
import os
from datetime import datetime

import pymysql

# ============================================================
# Configure Logging
# ============================================================
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# ============================================================
# Database Configuration (from Environment Variables)
# ============================================================
DB_HOST     = os.environ.get('DB_HOST', 'localhost')
DB_PORT     = int(os.environ.get('DB_PORT', 3306))
DB_USER     = os.environ.get('DB_USER', 'admin')
DB_PASSWORD = os.environ.get('DB_PASSWORD', '')
DB_NAME     = os.environ.get('DB_NAME', 'docu_vault_db')


def get_db_connection():
    """
    Establish a connection to the Amazon RDS MySQL database.
    """
    try:
        connection = pymysql.connect(
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME,
            connect_timeout=10,
            read_timeout=30,
            write_timeout=30,
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=False
        )
        logger.info(f"✅ Connected to RDS MySQL at {DB_HOST}")
        return connection
    except pymysql.MySQLError as e:
        logger.error(f"❌ Failed to connect to RDS: {e}")
        raise


def process_single_document(cursor, document):
    """
    Process a single document:
    1. Update status to 'processing'
    2. Simulate text audit/indexing (word count & page count)
    3. Update status to 'processed'
    """
    document_id = document['document_id']
    file_name = document['file_name']
    file_size = document['file_size_bytes'] or 0

    logger.info(f"📄 Processing document #{document_id}: '{document['title']}'")

    # Step 1: Mark as 'processing'
    cursor.execute(
        "UPDATE documents SET status = 'processing', updated_at = NOW() WHERE document_id = %s",
        (document_id,)
    )

    # Step 2: Simulate document processing/validation
    # In production, we would stream the S3 file and run text analysis/parsing.
    # Estimate word count based on file size (~6 bytes per word for standard text/PDFs)
    estimated_word_count = max(100, file_size // 6)

    # Estimate page count (rough average: ~250 words per page)
    estimated_page_count = max(1, estimated_word_count // 250)

    # Step 3: Mark as 'processed' with metadata
    cursor.execute("""
        UPDATE documents 
        SET status       = 'processed',
            word_count   = %s,
            page_count   = %s,
            processed_at = NOW(),
            updated_at   = NOW()
        WHERE document_id = %s
    """, (estimated_word_count, estimated_page_count, document_id))

    logger.info(
        f"  ✅ Document #{document_id} processed successfully — "
        f"~{estimated_word_count} words, ~{estimated_page_count} pages"
    )
    return True


def lambda_handler(event, context):
    """
    Main Lambda handler — triggered by EventBridge scheduled rule.
    """
    logger.info("=" * 60)
    logger.info("🚀 DocuVault Document Processor Lambda — Execution Started")
    logger.info(f"   Trigger: {event.get('source', 'manual')}")
    logger.info(f"   Time:    {datetime.utcnow().isoformat()}Z")
    logger.info("=" * 60)

    connection = None
    processed_count = 0
    failed_count = 0
    total_pending = 0

    try:
        # Connect to RDS
        connection = get_db_connection()

        with connection.cursor() as cursor:
            # ------------------------------------------------
            # Fetch all documents with status = 'pending'
            # ------------------------------------------------
            cursor.execute("""
                SELECT d.document_id, d.title, d.file_name, d.file_size_bytes,
                       d.s3_bucket, d.s3_key, d.user_id, d.collection_id,
                       CONCAT(u.first_name, ' ', u.last_name) AS user_name,
                       c.collection_name
                FROM documents d
                JOIN users u ON d.user_id = u.user_id
                JOIN collections c ON d.collection_id = c.collection_id
                WHERE d.status = 'pending'
                ORDER BY d.created_at ASC
            """)
            pending_documents = cursor.fetchall()
            total_pending = len(pending_documents)

            logger.info(f"📋 Found {total_pending} pending document(s)")

            if total_pending == 0:
                logger.info("✅ No pending documents. Exiting.")
                return {
                    'statusCode': 200,
                    'body': json.dumps({
                        'message': 'No pending documents to process',
                        'processed': 0,
                        'failed': 0,
                        'total_pending': 0
                    })
                }

            # ------------------------------------------------
            # Process each pending document
            # ------------------------------------------------
            for document in pending_documents:
                try:
                    success = process_single_document(cursor, document)
                    if success:
                        processed_count += 1
                except Exception as e:
                    failed_count += 1
                    logger.error(
                        f"  ❌ Failed to process document #{document['document_id']}: {e}"
                    )
                    # Mark as 'failed' so it doesn't block future runs
                    try:
                        cursor.execute(
                            "UPDATE documents SET status = 'failed', updated_at = NOW() WHERE document_id = %s",
                            (document['document_id'],)
                        )
                    except Exception:
                        pass

            # Commit all changes
            connection.commit()

        # ------------------------------------------------
        # Summary
        # ------------------------------------------------
        summary = {
            'message':         'Document processing complete',
            'total_pending':   total_pending,
            'processed':       processed_count,
            'failed':          failed_count,
            'timestamp':       datetime.utcnow().isoformat() + 'Z'
        }

        logger.info("=" * 60)
        logger.info(f"📊 Processing Summary:")
        logger.info(f"   Total Pending:  {total_pending}")
        logger.info(f"   Processed:      {processed_count}")
        logger.info(f"   Failed:         {failed_count}")
        logger.info("=" * 60)

        return {
            'statusCode': 200,
            'body': json.dumps(summary)
        }

    except pymysql.MySQLError as e:
        logger.error(f"❌ Database error: {e}")
        if connection:
            connection.rollback()
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': 'Database error occurred',
                'details': str(e)
            })
        }

    except Exception as e:
        logger.error(f"❌ Unexpected error: {e}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': 'Unexpected error occurred',
                'details': str(e)
            })
        }

    finally:
        if connection and connection.open:
            connection.close()
            logger.info("🔒 Database connection closed")


# ============================================================
# For local testing
# ============================================================
if __name__ == '__main__':
    # Simulate EventBridge event
    test_event = {
        'source': 'local-test',
        'detail-type': 'Manual Test',
        'detail': {}
    }
    result = lambda_handler(test_event, None)
    print(json.dumps(result, indent=2))
